// image taggers that turn a picture into Danbooru tags, run with ONNX Runtime. desktop only for now, the phones
// would need ONNX Runtime built for them
use serde::{Deserialize, Serialize};
use std::fs;
use std::path::PathBuf;
use std::sync::OnceLock;
use std::time::Duration;
use tauri::ipc::{Channel, Request, Response};
use tauri::{AppHandle, Manager};

use crate::tipo::{download_file, DownloadProgress};
use tauri_plugin_http::reqwest;

#[cfg(not(desktop))]
const DESKTOP_ONLY: &str = "The image taggers only run on desktop for now";

#[derive(Clone, Copy, PartialEq, Eq, Deserialize)]
pub enum TaggerModel {
    #[serde(rename = "wd")]
    Wd,
    #[serde(rename = "pixai")]
    PixAi,
    #[serde(rename = "camie")]
    Camie,
    #[serde(rename = "kagami")]
    Kagami,
}

impl TaggerModel {
    fn id(self) -> &'static str {
        match self {
            Self::Wd => "wd",
            Self::PixAi => "pixai",
            Self::Camie => "camie",
            Self::Kagami => "kagami",
        }
    }

    // the Hugging Face repo, then the model and its tag list in it
    fn files(self) -> (&'static str, &'static str, &'static str) {
        match self {
            Self::Wd => ("SmilingWolf/wd-eva02-large-tagger-v3", "model.onnx", "selected_tags.csv"),
            Self::PixAi => ("nocturna/pixai-tagger-v1.0-onnx", "model.onnx", "config.json"),
            Self::Camie => ("Camais03/camie-tagger-v2", "camie-tagger-v2.onnx", "camie-tagger-v2-metadata.json"),
            Self::Kagami => ("Redstonexs/kagami-24k", "onnx/model_prob.onnx", "selected_tags.csv"),
        }
    }

    fn folder(self, app: &AppHandle) -> Result<PathBuf, String> {
        Ok(app.path().app_data_dir().map_err(|error| error.to_string())?.join("models").join("taggers").join(self.id()))
    }

    // the files are saved under the last part of their name
    fn local_paths(self, app: &AppHandle) -> Result<(PathBuf, PathBuf), String> {
        let folder = self.folder(app)?;
        let (_, model, tags) = self.files();
        let file_name = |path: &str| path.rsplit('/').next().unwrap_or(path).to_string();
        Ok((folder.join(file_name(model)), folder.join(file_name(tags))))
    }
}

#[derive(Serialize)]
pub struct TagScore {
    name: String,
    // general, character, copyright, artist, meta or rating, the same names the app uses
    category: &'static str,
    score: f32,
}

#[tauri::command]
pub fn tagger_model_downloaded(app: AppHandle, model: TaggerModel) -> Result<bool, String> {
    let (model_path, tags_path) = model.local_paths(&app)?;
    Ok(model_path.exists() && tags_path.exists())
}

// the small tag list first, then the model with its progress
#[tauri::command]
pub async fn tagger_download_model(app: AppHandle, model: TaggerModel, on_progress: Channel<DownloadProgress>) -> Result<(), String> {
    #[cfg(not(desktop))]
    return Err(DESKTOP_ONLY.into());
    let (repo, model_file, tags_file) = model.files();
    let (model_path, tags_path) = model.local_paths(&app)?;
    let url = |file: &str| format!("https://huggingface.co/{repo}/resolve/main/{file}");
    download_file(&url(tags_file), &tags_path, |_, _| {}).await?;
    download_file(&url(model_file), &model_path, |downloaded, total| {
        let _ = on_progress.send(DownloadProgress { downloaded, total });
    })
    .await
}

#[tauri::command]
pub async fn tagger_delete_model(app: AppHandle, model: TaggerModel) -> Result<(), String> {
    #[cfg(desktop)]
    run::unload(model)?;
    let folder = model.folder(&app)?;
    fs::remove_dir_all(folder).map_err(|error| error.to_string())
}

// a file dropped on the window, which the webview only gets the path of
#[tauri::command]
pub async fn tagger_read_file(path: String) -> Result<Response, String> {
    let bytes = tauri::async_runtime::spawn_blocking(move || fs::read(path))
        .await
        .map_err(|error| error.to_string())?
        .map_err(|error| error.to_string())?;
    Ok(Response::new(bytes))
}

// Danbooru turns away browser-like agents but lets a plain app name through, Gelbooru and Pixiv want a browser
const APP_AGENT: &str = "BocchiTagger/1.0";
const BROWSER_AGENT: &str = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36";

static HTTP_CLIENT: OnceLock<reqwest::Client> = OnceLock::new();

fn http_client() -> Result<&'static reqwest::Client, String> {
    if let Some(client) = HTTP_CLIENT.get() {
        return Ok(client);
    }
    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(30))
        .build()
        .map_err(|error| error.to_string())?;
    Ok(HTTP_CLIENT.get_or_init(|| client))
}

async fn get(url: &str, agent: &str, referer: Option<&str>) -> Result<reqwest::Response, String> {
    let mut request = http_client()?.get(url).header(reqwest::header::USER_AGENT, agent);
    if let Some(referer) = referer {
        request = request.header("Referer", referer);
    }
    request.send().await.and_then(|response| response.error_for_status()).map_err(|error| error.to_string())
}

fn host_is(host: &str, domain: &str) -> bool {
    host == domain || host.ends_with(&format!(".{domain}"))
}

// the full image behind a Danbooru, Gelbooru or Pixiv post link, or a link straight to an image. Gelbooru's API
// needs a key, so its post page is read for the image instead. a Pixiv post gives its first page, and one only
// shown to logged in users can't be fetched
#[tauri::command]
pub async fn tagger_fetch_url(url: String) -> Result<Response, String> {
    let parsed = reqwest::Url::parse(url.trim()).map_err(|_| "That isn't a link".to_string())?;
    let host = parsed.host_str().unwrap_or("");
    let segments: Vec<&str> = parsed.path_segments().map(|segments| segments.collect()).unwrap_or_default();
    let after = |segment: &str| segments.iter().position(|each| *each == segment).and_then(|index| segments.get(index + 1)).copied();

    let (image_url, agent, referer) = if host_is(host, "donmai.us") {
        let id = after("posts").ok_or("Not a Danbooru post link")?;
        let text = get(&format!("https://{host}/posts/{id}.json"), APP_AGENT, None).await?.text().await.map_err(|error| error.to_string())?;
        let post: serde_json::Value = serde_json::from_str(&text).map_err(|error| error.to_string())?;
        let file = post["file_url"].as_str().or(post["large_file_url"].as_str()).ok_or("Danbooru didn't give that post's image")?;
        (file.to_string(), APP_AGENT, None)
    } else if host_is(host, "gelbooru.com") {
        let page = get(parsed.as_str(), BROWSER_AGENT, None).await?.text().await.map_err(|error| error.to_string())?;
        let marker = "<meta property=\"og:image\" content=\"";
        let start = page.find(marker).ok_or("Gelbooru's page has no image, the post may need a login")? + marker.len();
        let end = page[start..].find('"').ok_or("Gelbooru's page has no image")?;
        (page[start..start + end].to_string(), BROWSER_AGENT, Some("https://gelbooru.com/"))
    } else if host_is(host, "pixiv.net") {
        let id = after("artworks").ok_or("Not a Pixiv artwork link")?;
        let text = get(&format!("https://www.pixiv.net/ajax/illust/{id}"), BROWSER_AGENT, Some("https://www.pixiv.net/"))
            .await?
            .text()
            .await
            .map_err(|error| error.to_string())?;
        let illust: serde_json::Value = serde_json::from_str(&text).map_err(|error| error.to_string())?;
        let original = illust["body"]["urls"]["original"].as_str().ok_or("Pixiv didn't give that artwork's image, it may need a login")?;
        (original.to_string(), BROWSER_AGENT, Some("https://www.pixiv.net/"))
    } else {
        (parsed.to_string(), BROWSER_AGENT, None)
    };

    let bytes = get(&image_url, agent, referer).await?.bytes().await.map_err(|error| error.to_string())?;
    Ok(Response::new(bytes.to_vec()))
}

// the image's bytes come as the request body and the model as a header, so a big image isn't sent as JSON
#[tauri::command]
pub async fn tagger_run(app: AppHandle, request: Request<'_>) -> Result<Vec<TagScore>, String> {
    #[cfg(not(desktop))]
    return Err(DESKTOP_ONLY.into());
    let model: TaggerModel = serde_json::from_value(serde_json::Value::String(
        request.headers().get("model").and_then(|value| value.to_str().ok()).ok_or("no model given")?.to_string(),
    ))
    .map_err(|error| error.to_string())?;
    let tauri::ipc::InvokeBody::Raw(image) = request.body() else {
        return Err("the image should be sent as raw bytes".into());
    };
    let image = image.clone();
    let paths = model.local_paths(&app)?;
    // the run module only exists on desktop, a phone has returned above
    #[cfg(desktop)]
    return tauri::async_runtime::spawn_blocking(move || run::tag(model, &paths, &image)).await.map_err(|error| error.to_string())?;
}

#[cfg(desktop)]
mod run {
    use super::{TagScore, TaggerModel};
    use image::imageops::FilterType;
    use image::{Rgb, RgbImage};
    use ort::session::Session;
    use ort::value::{Tensor, ValueType};
    use std::path::PathBuf;
    use std::sync::{Mutex, OnceLock};

    // scores under this aren't sent back, the page's threshold is never set this low
    const MIN_SCORE: f32 = 0.05;

    enum Normalise {
        // 0 to 255 as they are
        Raw,
        // to -1..1
        Half,
        ImageNet,
    }

    // how each model wants its picture, from its own inference code. the size and channel layout come from the
    // model's input when it states them
    struct Prep {
        default_size: u32,
        pad: [u8; 3],
        bgr: bool,
        normalise: Normalise,
        filter: FilterType,
        // the output with the scores, and whether they still need a sigmoid
        output: usize,
        sigmoid: bool,
    }

    fn prep(model: TaggerModel) -> Prep {
        match model {
            TaggerModel::Wd => Prep { default_size: 448, pad: [255; 3], bgr: true, normalise: Normalise::Raw, filter: FilterType::CatmullRom, output: 0, sigmoid: false },
            TaggerModel::Kagami => Prep { default_size: 448, pad: [255; 3], bgr: true, normalise: Normalise::Half, filter: FilterType::CatmullRom, output: 0, sigmoid: false },
            // padded with ImageNet's mean colour, which normalises to 0. the second output is the refined one
            TaggerModel::Camie => Prep { default_size: 512, pad: [124, 116, 104], bgr: false, normalise: Normalise::ImageNet, filter: FilterType::Lanczos3, output: 1, sigmoid: true },
            TaggerModel::PixAi => Prep { default_size: 1008, pad: [0; 3], bgr: false, normalise: Normalise::Half, filter: FilterType::CatmullRom, output: 0, sigmoid: false },
        }
    }

    struct Loaded {
        model: TaggerModel,
        session: Session,
        tags: Vec<(String, &'static str)>,
    }

    // the last model used stays loaded, they take a few seconds to load
    static LOADED: Mutex<Option<Loaded>> = Mutex::new(None);
    static ENVIRONMENT: OnceLock<ort::environment::Environment> = OnceLock::new();

    pub fn unload(model: TaggerModel) -> Result<(), String> {
        let mut loaded = LOADED.lock().map_err(|error| error.to_string())?;
        if loaded.as_ref().is_some_and(|loaded| loaded.model == model) {
            *loaded = None;
        }
        Ok(())
    }

    pub fn tag(model: TaggerModel, (model_path, tags_path): &(PathBuf, PathBuf), image: &[u8]) -> Result<Vec<TagScore>, String> {
        let mut loaded = LOADED.lock().map_err(|error| error.to_string())?;
        if loaded.as_ref().is_none_or(|loaded| loaded.model != model) {
            *loaded = None;
            let environment = match ENVIRONMENT.get() {
                Some(environment) => environment,
                None => {
                    let built = ort::init().build().map_err(|error| error.to_string())?;
                    ENVIRONMENT.get_or_init(|| built)
                }
            };
            let builder = Session::builder(environment).map_err(|error| error.to_string())?;
            // the GPU through DirectML on Windows, which can't use ONNX Runtime's memory patterns
            #[cfg(windows)]
            let builder = {
                allow_directml(model_path)?;
                let builder = builder
                    .with_memory_pattern(false)
                    .and_then(|builder| builder.with_execution_providers([ort::ep::DirectML::default().build()]))
                    .map_err(|error| error.to_string())?;
                // DirectML fuses a model into as few GPU jobs as it can, and PixAI's attention over a 1008 px image
                // then runs longer than Windows lets one job take before it resets the GPU. unfused it's ~0.5 s, the
                // other models are about a fifth faster fused
                if model == TaggerModel::PixAi {
                    builder.with_config_entry("ep.dml.disable_graph_fusion", "1").map_err(|error| error.to_string())?
                } else {
                    builder
                }
            };
            let session = { builder }.commit_from_file(model_path).map_err(|error| error.to_string())?;
            *loaded = Some(Loaded { model, session, tags: read_tags(model, tags_path)? });
        }
        let Loaded { session, tags, .. } = loaded.as_mut().expect("loaded above");
        let prep = prep(model);

        // NCHW has the 3 colour channels second, NHWC last. a dynamic size is -1
        let shape: Vec<i64> = match session.inputs()[0].dtype() {
            ValueType::Tensor { shape, .. } => shape.to_vec(),
            _ => return Err("the model's input isn't an image".into()),
        };
        let channels_first = shape.get(1) == Some(&3);
        let stated_size = if channels_first { shape.get(2) } else { shape.get(1) };
        let size = stated_size.copied().filter(|size| *size > 0).map_or(prep.default_size, |size| size as u32);

        let picture = square(image, size, &prep)?;
        let pixels = (size * size) as usize;
        let mut data = vec![0f32; pixels * 3];
        for (index, Rgb(rgb)) in picture.pixels().enumerate() {
            for channel in 0..3 {
                let value = rgb[if prep.bgr { 2 - channel } else { channel }] as f32;
                let normalised = match prep.normalise {
                    Normalise::Raw => value,
                    Normalise::Half => (value / 255.0 - 0.5) / 0.5,
                    Normalise::ImageNet => {
                        const MEAN: [f32; 3] = [0.485, 0.456, 0.406];
                        const STD: [f32; 3] = [0.229, 0.224, 0.225];
                        (value / 255.0 - MEAN[channel]) / STD[channel]
                    }
                };
                data[if channels_first { channel * pixels + index } else { index * 3 + channel }] = normalised;
            }
        }
        let dims: [i64; 4] = if channels_first { [1, 3, size as i64, size as i64] } else { [1, size as i64, size as i64, 3] };
        let tensor = Tensor::from_array((dims, data)).map_err(|error| error.to_string())?;
        let outputs = session.run(ort::inputs![tensor]).map_err(|error| error.to_string())?;
        let (_, scores) = outputs[prep.output].try_extract_tensor::<f32>().map_err(|error| error.to_string())?;

        let mut found: Vec<TagScore> = scores
            .iter()
            .zip(tags.iter())
            .map(|(score, (name, category))| (if prep.sigmoid { 1.0 / (1.0 + (-score).exp()) } else { *score }, name, category))
            .filter(|(score, _, _)| *score >= MIN_SCORE)
            .map(|(score, name, category)| TagScore { name: name.clone(), category, score })
            .collect();
        found.sort_by(|a, b| b.score.total_cmp(&a.score));
        Ok(found)
    }

    // PyTorch's newer exporter, which PixAI's and Kagami's files come from, marks every Reshape allowzero=1, and
    // DirectML won't run those. it only matters for reshaping to an empty dimension, which none of them do, so the
    // flag is turned off in the file once. the byte is changed in place so nothing else moves, and a marker file
    // beside it remembers it's done. the results match running the original on the CPU
    #[cfg(windows)]
    fn allow_directml(model_path: &std::path::Path) -> Result<(), String> {
        const ALLOW_ZERO: &[u8] = b"\x0a\x09allowzero\x18\x01";
        let marker = model_path.with_extension("directml");
        if marker.exists() {
            return Ok(());
        }
        let mut bytes = std::fs::read(model_path).map_err(|error| error.to_string())?;
        let found: Vec<usize> = memchr::memmem::find_iter(&bytes, ALLOW_ZERO).collect();
        if !found.is_empty() {
            for start in found {
                bytes[start + ALLOW_ZERO.len() - 1] = 0;
            }
            // written beside it and swapped in, so a crash halfway never leaves a broken model
            let patched = model_path.with_extension("onnx.part");
            std::fs::write(&patched, &bytes).map_err(|error| error.to_string())?;
            std::fs::rename(&patched, model_path).map_err(|error| error.to_string())?;
        }
        std::fs::write(marker, "").map_err(|error| error.to_string())
    }

    // composited onto white like the taggers' own code, fitted inside the square and centred on the padding colour
    fn square(image: &[u8], size: u32, prep: &Prep) -> Result<RgbImage, String> {
        let decoded = image::load_from_memory(image).map_err(|error| error.to_string())?.to_rgba8();
        let mut flattened = RgbImage::new(decoded.width(), decoded.height());
        for (x, y, pixel) in decoded.enumerate_pixels() {
            let alpha = pixel[3] as u32;
            let blend = |channel: u8| ((channel as u32 * alpha + 255 * (255 - alpha)) / 255) as u8;
            flattened.put_pixel(x, y, Rgb([blend(pixel[0]), blend(pixel[1]), blend(pixel[2])]));
        }
        let scale = size as f32 / flattened.width().max(flattened.height()) as f32;
        let width = ((flattened.width() as f32 * scale).round() as u32).clamp(1, size);
        let height = ((flattened.height() as f32 * scale).round() as u32).clamp(1, size);
        let resized = image::imageops::resize(&flattened, width, height, prep.filter);
        let mut canvas = RgbImage::from_pixel(size, size, Rgb(prep.pad));
        image::imageops::overlay(&mut canvas, &resized, ((size - width) / 2) as i64, ((size - height) / 2) as i64);
        Ok(canvas)
    }

    // each model's tag list in output order, with the app's category names
    fn read_tags(model: TaggerModel, path: &PathBuf) -> Result<Vec<(String, &'static str)>, String> {
        let text = std::fs::read_to_string(path).map_err(|error| error.to_string())?;
        let category = |name: &str| match name {
            "character" => "character",
            "copyright" => "copyright",
            // PixAI calls artists style
            "artist" | "style" => "artist",
            "meta" | "year" => "meta",
            "rating" => "rating",
            _ => "tag",
        };
        match model {
            // tag_id,name,category,count... with Danbooru's category numbers, a name in quotes when it has a comma
            TaggerModel::Wd | TaggerModel::Kagami => Ok(text
                .lines()
                .skip(1)
                .filter(|line| !line.is_empty())
                .map(|line| {
                    let rest = line.split_once(',').map_or("", |(_, rest)| rest);
                    let (name, after) = match rest.strip_prefix('"') {
                        Some(quoted) => quoted.split_once("\",").unwrap_or((quoted, "")),
                        None => rest.split_once(',').unwrap_or((rest, "")),
                    };
                    let code = after.split(',').next().unwrap_or("0");
                    let category = match code {
                        "9" => "rating",
                        "4" => "character",
                        "3" => "copyright",
                        "1" => "artist",
                        "5" => "meta",
                        _ => "tag",
                    };
                    (name.to_string(), category)
                })
                .collect()),
            // the tags in order, and how many of each category come one after another
            TaggerModel::PixAi => {
                let config: serde_json::Value = serde_json::from_str(&text).map_err(|error| error.to_string())?;
                let names = config["tags"].as_array().ok_or("no tags in config.json")?;
                let mut categories = Vec::with_capacity(names.len());
                for split in config["tags_split"].as_array().ok_or("no tags_split in config.json")? {
                    let name = split[0].as_str().unwrap_or("general");
                    categories.extend(std::iter::repeat_n(category(name), split[1].as_u64().unwrap_or(0) as usize));
                }
                Ok(names.iter().enumerate().map(|(index, name)| (name.as_str().unwrap_or("").to_string(), categories.get(index).copied().unwrap_or("tag"))).collect())
            }
            // an index to name map and a name to category map
            TaggerModel::Camie => {
                let metadata: serde_json::Value = serde_json::from_str(&text).map_err(|error| error.to_string())?;
                let mapping = &metadata["dataset_info"]["tag_mapping"];
                let total = metadata["dataset_info"]["total_tags"].as_u64().ok_or("no total_tags in the metadata")? as usize;
                Ok((0..total)
                    .map(|index| {
                        let name = mapping["idx_to_tag"][index.to_string()].as_str().unwrap_or("").to_string();
                        let tag_category = category(mapping["tag_to_category"][&name].as_str().unwrap_or("general"));
                        (name, tag_category)
                    })
                    .collect())
            }
        }
    }
}
