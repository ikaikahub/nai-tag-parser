// Embedded Danbooru / Gelbooru / nhentai browser overlay for desktop (multi-webview child inside the main window).
// Android uses a native WebView overlay in BooruBrowser.kt.
use serde::{Deserialize, Serialize};
use std::time::Duration;
use tauri::{AppHandle, Url};

#[cfg(desktop)]
use std::sync::{Arc, Mutex};
#[cfg(desktop)]
use tauri::webview::{NewWindowResponse, PageLoadEvent, WebviewBuilder};
#[cfg(desktop)]
use tauri::{Emitter, LogicalPosition, LogicalSize, Manager, Rect, WebviewUrl};

#[cfg(desktop)]
const BOORU_LABEL: &str = "booru";
#[cfg(desktop)]
const DEFAULT_URL: &str = "https://danbooru.donmai.us/posts";
const APP_AGENT: &str = "BocchiTagger/1.0";

// Extracts categorized tags straight from the loaded Danbooru, Gelbooru, or nhentai page DOM.
// Wrapped in try/catch because WebView2 drops uncaught script exceptions instead of calling back.
#[cfg(desktop)]
const EXTRACT_TAGS_JS: &str = r#"(() => {
  try {
    const tags = [];
    const seen = new Set();
    const add = (raw, category) => {
      const name = (raw || '').trim();
      if (!name || seen.has(name)) return;
      seen.add(name);
      tags.push({ name, category });
    };

    const danbooruItems = document.querySelectorAll('#tag-list li[data-tag-name]');
    if (danbooruItems.length) {
      for (const li of danbooruItems) {
        const name = li.getAttribute('data-tag-name');
        const cls = li.className || '';
        let category = 'tag';
        if (cls.includes('tag-type-1')) category = 'artist';
        else if (cls.includes('tag-type-3')) category = 'copyright';
        else if (cls.includes('tag-type-4')) category = 'character';
        else if (cls.includes('tag-type-5')) category = 'meta';
        add(name, category);
      }
      return JSON.stringify(tags);
    }

    const gelbooruItems = document.querySelectorAll('#tag-list li[class*="tag-type-"]');
    if (gelbooruItems.length) {
      for (const li of gelbooruItems) {
        const cls = li.className || '';
        let category = 'tag';
        if (cls.includes('tag-type-artist')) category = 'artist';
        else if (cls.includes('tag-type-copyright')) category = 'copyright';
        else if (cls.includes('tag-type-character')) category = 'character';
        else if (cls.includes('tag-type-metadata')) category = 'meta';
        const link = li.querySelector('a[href*="page=post"][href*="tags="]') || li.querySelector('a:last-of-type');
        if (!link) continue;
        let raw = '';
        try {
          raw = new URL(link.href, location.href).searchParams.get('tags') || '';
        } catch {}
        add(raw || link.textContent, category);
      }
      return JSON.stringify(tags);
    }

    // nhentai gallery page: #tags a.tag with /tag/, /artist/, /character/, /parody/ hrefs
    const nhentaiLinks = document.querySelectorAll(
      '#tags a.tag[href^="/tag/"], #tags a.tag[href^="/artist/"], #tags a.tag[href^="/character/"], #tags a.tag[href^="/parody/"], a.tag[href^="/tag/"], a.tag[href^="/artist/"], a.tag[href^="/character/"], a.tag[href^="/parody/"]'
    );
    if (nhentaiLinks.length) {
      for (const link of nhentaiLinks) {
        const href = link.getAttribute('href') || '';
        let category = 'tag';
        if (href.startsWith('/artist/')) category = 'artist';
        else if (href.startsWith('/character/')) category = 'character';
        else if (href.startsWith('/parody/')) category = 'copyright';
        const nameEl = link.querySelector('.name');
        add(nameEl ? nameEl.textContent : link.textContent, category);
      }
      return JSON.stringify(tags);
    }

    const dataTags = document.querySelector('#image-container[data-tags]')?.getAttribute('data-tags');
    if (dataTags) {
      for (const t of dataTags.split(/\s+/)) add(t, 'tag');
      return JSON.stringify(tags);
    }

    const textarea = document.querySelector('textarea#tags');
    if (textarea && textarea.value) {
      for (const t of textarea.value.split(/\s+/)) add(t, 'tag');
      return JSON.stringify(tags);
    }

    return JSON.stringify(tags);
  } catch {
    return '[]';
  }
})()"#;

#[derive(Clone, Serialize, Deserialize)]
pub struct BooruTag {
    pub name: String,
    pub category: String,
}

#[cfg(desktop)]
#[derive(Clone, Serialize)]
struct BooruStateEvent {
    url: String,
    loading: bool,
}

#[cfg(desktop)]
fn logical_rect(x: f64, y: f64, width: f64, height: f64) -> Rect {
    Rect {
        position: LogicalPosition::new(x, y).into(),
        size: LogicalSize::new(width.max(1.0), height.max(1.0)).into(),
    }
}

#[cfg(desktop)]
fn host_matches(host: &str, domain: &str) -> bool {
    host == domain || host.ends_with(&format!(".{domain}"))
}

#[cfg(desktop)]
fn is_booru_host(host: &str) -> bool {
    host_matches(host, "donmai.us") || host_matches(host, "gelbooru.com") || host_matches(host, "nhentai.net")
}

// Only allows navigating within the supported booru sites (plus challenge frames like Cloudflare Turnstile),
// blocking ad redirects and popunder hijacks completely.
#[cfg(desktop)]
fn is_allowed_navigation(url: &Url) -> bool {
    match url.scheme() {
        "about" | "blob" | "data" => true,
        "http" | "https" => {
            let host = url.host_str().unwrap_or("").to_ascii_lowercase();
            is_booru_host(&host)
                || host_matches(&host, "challenges.cloudflare.com")
                || host_matches(&host, "hcaptcha.com")
                || host_matches(&host, "recaptcha.net")
        }
        _ => false,
    }
}

#[cfg(desktop)]
fn emit_state(app: &AppHandle, url: String, loading: bool) {
    let _ = app.emit_to("main", "booru-state", BooruStateEvent { url, loading });
}

#[cfg(desktop)]
fn parse_tags_result(raw: &str) -> Vec<BooruTag> {
    if let Ok(inner) = serde_json::from_str::<String>(raw) {
        if let Ok(tags) = serde_json::from_str::<Vec<BooruTag>>(&inner) {
            return tags;
        }
    }
    serde_json::from_str::<Vec<BooruTag>>(raw).unwrap_or_default()
}

async fn fetch_danbooru_tags(url: &Url) -> Option<Vec<BooruTag>> {
    let host = url.host_str()?;
    if host != "donmai.us" && !host.ends_with(".donmai.us") {
        return None;
    }
    let segments: Vec<&str> = url.path_segments()?.filter(|s| !s.is_empty()).collect();
    if segments.len() != 2 || segments[0] != "posts" || !segments[1].chars().all(|c| c.is_ascii_digit()) {
        return None;
    }
    let id = segments[1];
    let client = tauri_plugin_http::reqwest::Client::builder().timeout(Duration::from_secs(15)).build().ok()?;
    let response = client
        .get(format!("https://{host}/posts/{id}.json"))
        .header(tauri_plugin_http::reqwest::header::USER_AGENT, APP_AGENT)
        .send()
        .await
        .ok()?
        .error_for_status()
        .ok()?;
    let text = response.text().await.ok()?;
    let post: serde_json::Value = serde_json::from_str(&text).ok()?;
    let mut tags = Vec::new();
    for (field, category) in [
        ("tag_string_artist", "artist"),
        ("tag_string_copyright", "copyright"),
        ("tag_string_character", "character"),
        ("tag_string_general", "tag"),
        ("tag_string_meta", "meta"),
    ] {
        if let Some(list) = post[field].as_str() {
            for name in list.split_whitespace() {
                tags.push(BooruTag { name: name.to_string(), category: category.to_string() });
            }
        }
    }
    (!tags.is_empty()).then_some(tags)
}

async fn fetch_nhentai_tags(url: &Url) -> Option<Vec<BooruTag>> {
    let host = url.host_str()?;
    if host != "nhentai.net" && !host.ends_with(".nhentai.net") {
        return None;
    }
    let segments: Vec<&str> = url.path_segments()?.filter(|s| !s.is_empty()).collect();
    if segments.len() < 2 || segments.len() > 3 || segments[0] != "g" || !segments[1].chars().all(|c| c.is_ascii_digit()) {
        return None;
    }
    if segments.len() == 3 && !segments[2].chars().all(|c| c.is_ascii_digit()) {
        return None;
    }
    let id = segments[1];
    let client = tauri_plugin_http::reqwest::Client::builder().timeout(Duration::from_secs(15)).build().ok()?;
    let response = client
        .get(format!("https://nhentai.net/api/v2/galleries/{id}"))
        .header(tauri_plugin_http::reqwest::header::USER_AGENT, APP_AGENT)
        .send()
        .await
        .ok()?
        .error_for_status()
        .ok()?;
    let text = response.text().await.ok()?;
    let gallery: serde_json::Value = serde_json::from_str(&text).ok()?;
    let mut tags = Vec::new();
    for item in gallery["tags"].as_array()? {
        let Some(name) = item["name"].as_str() else { continue };
        let category = match item["type"].as_str().unwrap_or("") {
            "artist" => "artist",
            "character" => "character",
            "parody" => "copyright",
            "tag" => "tag",
            // skip language, category, group (e.g. english, doujinshi, circle name)
            _ => continue,
        };
        tags.push(BooruTag { name: name.to_string(), category: category.to_string() });
    }
    (!tags.is_empty()).then_some(tags)
}

async fn fetch_tags_by_url(url: &Url) -> Option<Vec<BooruTag>> {
    if let Some(tags) = fetch_danbooru_tags(url).await {
        return Some(tags);
    }
    fetch_nhentai_tags(url).await
}

#[tauri::command]
pub async fn booru_fetch_post_tags(url: String) -> Result<Vec<BooruTag>, String> {
    let parsed = Url::parse(&url).map_err(|e| e.to_string())?;
    fetch_tags_by_url(&parsed).await.ok_or_else(|| "No tags found for this post".into())
}

#[tauri::command]
pub async fn booru_open(app: AppHandle, url: Option<String>, x: f64, y: f64, width: f64, height: f64) -> Result<String, String> {
    #[cfg(not(desktop))]
    {
        let _ = (app, url, x, y, width, height);
        return Err("Embedded booru browser is handled natively on mobile".into());
    }
    #[cfg(desktop)]
    {
        // Window::add_child and Webview::url dispatch to the main thread and block waiting for it, so this
        // command must stay async (off the main thread) to avoid deadlocking the UI loop on Windows
        tauri::async_runtime::spawn_blocking(move || {
            if let Some(webview) = app.get_webview(BOORU_LABEL) {
                webview.set_bounds(logical_rect(x, y, width, height)).map_err(|e| e.to_string())?;
                webview.show().map_err(|e| e.to_string())?;
                if let Some(target) = url {
                    let parsed = Url::parse(&target).map_err(|e| e.to_string())?;
                    webview.navigate(parsed).map_err(|e| e.to_string())?;
                    emit_state(&app, target.clone(), true);
                    return Ok(target);
                }
                let current = webview.url().map(|u| u.to_string()).unwrap_or_else(|_| DEFAULT_URL.to_string());
                emit_state(&app, current.clone(), false);
                return Ok(current);
            }

            let target = url.unwrap_or_else(|| DEFAULT_URL.to_string());
            let parsed = Url::parse(&target).map_err(|e| e.to_string())?;
            let window = app.get_window("main").ok_or("Main window not found")?;

            let load_app = app.clone();
            let new_win_app = app.clone();
            let builder = WebviewBuilder::new(BOORU_LABEL, WebviewUrl::External(parsed))
                .on_navigation(|url| is_allowed_navigation(url))
                .on_page_load(move |_webview, payload| {
                    let loading = matches!(payload.event(), PageLoadEvent::Started);
                    emit_state(&load_app, payload.url().to_string(), loading);
                })
                .on_new_window(move |new_url, _features| {
                    let allowed_booru = matches!(new_url.scheme(), "http" | "https")
                        && new_url.host_str().is_some_and(|host| is_booru_host(&host.to_ascii_lowercase()));
                    if allowed_booru {
                        if let Some(webview) = new_win_app.get_webview(BOORU_LABEL) {
                            let _ = webview.navigate(new_url);
                        }
                    }
                    NewWindowResponse::Deny
                });

            window
                .add_child(builder, LogicalPosition::new(x, y), LogicalSize::new(width.max(1.0), height.max(1.0)))
                .map_err(|e| e.to_string())?;
            emit_state(&app, target.clone(), true);
            Ok(target)
        })
        .await
        .map_err(|e| e.to_string())?
    }
}

#[tauri::command]
pub async fn booru_set_bounds(app: AppHandle, x: f64, y: f64, width: f64, height: f64) -> Result<(), String> {
    #[cfg(not(desktop))]
    {
        let _ = (app, x, y, width, height);
        return Ok(());
    }
    #[cfg(desktop)]
    {
        if let Some(webview) = app.get_webview(BOORU_LABEL) {
            webview.set_bounds(logical_rect(x, y, width, height)).map_err(|e| e.to_string())?;
        }
        Ok(())
    }
}

#[tauri::command]
pub async fn booru_hide(app: AppHandle) -> Result<(), String> {
    #[cfg(not(desktop))]
    {
        let _ = app;
        return Ok(());
    }
    #[cfg(desktop)]
    {
        if let Some(webview) = app.get_webview(BOORU_LABEL) {
            webview.hide().map_err(|e| e.to_string())?;
        }
        Ok(())
    }
}

#[tauri::command]
pub async fn booru_navigate(app: AppHandle, url: String) -> Result<(), String> {
    #[cfg(not(desktop))]
    {
        let _ = (app, url);
        return Ok(());
    }
    #[cfg(desktop)]
    {
        let webview = app.get_webview(BOORU_LABEL).ok_or("Browser is not open")?;
        let parsed = Url::parse(&url).map_err(|e| e.to_string())?;
        webview.navigate(parsed).map_err(|e| e.to_string())?;
        emit_state(&app, url, true);
        Ok(())
    }
}

#[tauri::command]
pub async fn booru_history(app: AppHandle, action: String) -> Result<(), String> {
    #[cfg(not(desktop))]
    {
        let _ = (app, action);
        return Ok(());
    }
    #[cfg(desktop)]
    {
        let webview = app.get_webview(BOORU_LABEL).ok_or("Browser is not open")?;
        match action.as_str() {
            "back" => webview.eval("history.back()").map_err(|e| e.to_string()),
            "forward" => webview.eval("history.forward()").map_err(|e| e.to_string()),
            "reload" => webview.reload().map_err(|e| e.to_string()),
            _ => Err("Unknown browser action".into()),
        }
    }
}

#[tauri::command]
pub async fn booru_extract_tags(app: AppHandle) -> Result<Vec<BooruTag>, String> {
    #[cfg(not(desktop))]
    {
        let _ = app;
        return Err("Embedded booru browser is handled natively on mobile".into());
    }
    #[cfg(desktop)]
    {
        let webview = app.get_webview(BOORU_LABEL).ok_or("Browser is not open")?;
        let (tx, rx) = tokio::sync::oneshot::channel::<String>();
        let sender = Arc::new(Mutex::new(Some(tx)));
        webview
            .eval_with_callback(EXTRACT_TAGS_JS, move |result| {
                if let Some(tx) = sender.lock().ok().and_then(|mut slot| slot.take()) {
                    let _ = tx.send(result);
                }
            })
            .map_err(|e| e.to_string())?;

        let raw = tokio::time::timeout(Duration::from_secs(5), rx)
            .await
            .map_err(|_| "Timed out reading tags from the page".to_string())?
            .map_err(|_| "Couldn't read tags from the page".to_string())?;

        let tags = parse_tags_result(&raw);
        if !tags.is_empty() {
            return Ok(tags);
        }

        if let Ok(url) = webview.url() {
            if let Some(fallback) = fetch_tags_by_url(&url).await {
                return Ok(fallback);
            }
        }
        Err("No tags found on this page".into())
    }
}
