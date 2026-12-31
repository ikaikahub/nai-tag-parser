package com.j.nai_advanced_tag_manager

import android.annotation.SuppressLint
import android.app.Activity
import android.app.Dialog
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.net.Uri
import android.util.TypedValue
import android.view.Gravity
import android.view.KeyEvent
import android.view.View
import android.view.ViewGroup
import android.view.WindowManager
import android.webkit.CookieManager
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.ProgressBar
import android.widget.TextView
import android.widget.Toast
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import org.json.JSONArray
import org.json.JSONObject

private const val DANBOORU_HOME = "https://danbooru.donmai.us/posts"
private const val GELBOORU_HOME = "https://gelbooru.com/index.php?page=post&s=list"
private const val NHENTAI_HOME = "https://nhentai.net/"

// Bocchi Tagger theme palette (matches src/app.css)
private val COLOR_BG = Color.parseColor("#13152c")
private val COLOR_CARD = Color.parseColor("#0e0f21")
private val COLOR_BORDER = Color.parseColor("#22253f")
private val COLOR_FG = Color.parseColor("#f2f2f7")
private val COLOR_MUTED = Color.parseColor("#9a9cb3")
private val COLOR_PRIMARY = Color.parseColor("#f5f3c2")
private val COLOR_PRIMARY_FG = Color.parseColor("#13152c")

private const val EXTRACT_TAGS_JS = """(() => {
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
})()"""

// Native mobile in-app browser overlay for Danbooru and Gelbooru.
// Kept alive when hidden so cookies, login, and scroll position persist across opens.
class BooruBrowser(
  private val activity: Activity,
  private val onTagsExtracted: (payloadJson: String) -> Unit,
) {
  private var dialog: Dialog? = null
  private var booruWebView: WebView? = null
  private var backButton: TextView? = null
  private var forwardButton: TextView? = null
  private var danbooruTab: TextView? = null
  private var gelbooruTab: TextView? = null
  private var nhentaiTab: TextView? = null
  private var urlLabel: TextView? = null
  private var statusLabel: TextView? = null
  private var useTagsButton: TextView? = null
  private var progressBar: ProgressBar? = null
  private var currentUrl: String = DANBOORU_HOME
  private var extracting = false

  private data class BooruPost(val site: String, val postId: String)

  fun open(startUrl: String?) {
    val existing = dialog
    if (existing != null) {
      if (!startUrl.isNullOrBlank() && booruWebView?.url.isNullOrBlank()) {
        booruWebView?.loadUrl(startUrl)
      }
      existing.show()
      updateUi()
      return
    }
    buildDialog(startUrl?.takeIf { it.isNotBlank() } ?: DANBOORU_HOME)
  }

  fun destroy() {
    dialog?.dismiss()
    dialog = null
    booruWebView?.destroy()
    booruWebView = null
  }

  private fun dp(value: Int): Int =
    TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, value.toFloat(), activity.resources.displayMetrics).toInt()

  private fun roundedBg(fill: Int, stroke: Int? = null, radiusDp: Int = 6): GradientDrawable =
    GradientDrawable().apply {
      shape = GradientDrawable.RECTANGLE
      cornerRadius = dp(radiusDp).toFloat()
      setColor(fill)
      if (stroke != null) setStroke(dp(1), stroke)
    }

  private fun iconButton(symbol: String, description: String, onClick: () -> Unit): TextView =
    TextView(activity).apply {
      text = symbol
      contentDescription = description
      setTextColor(COLOR_FG)
      setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f)
      gravity = Gravity.CENTER
      minWidth = dp(36)
      minHeight = dp(36)
      setPadding(dp(6), dp(4), dp(6), dp(4))
      setOnClickListener { onClick() }
    }

  private fun siteTab(label: String, targetUrl: String): TextView =
    TextView(activity).apply {
      text = label
      setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
      typeface = Typeface.DEFAULT_BOLD
      gravity = Gravity.CENTER
      maxLines = 1
      ellipsize = android.text.TextUtils.TruncateAt.END
      setPadding(dp(8), dp(7), dp(8), dp(7))
      setOnClickListener { booruWebView?.loadUrl(targetUrl) }
    }

  @SuppressLint("SetJavaScriptEnabled")
  private fun buildDialog(initialUrl: String) {
    val root = LinearLayout(activity).apply {
      orientation = LinearLayout.VERTICAL
      setBackgroundColor(COLOR_BG)
      layoutParams = ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT)
    }

    val navBar = LinearLayout(activity).apply {
      orientation = LinearLayout.HORIZONTAL
      gravity = Gravity.CENTER_VERTICAL
      setBackgroundColor(COLOR_CARD)
      setPadding(dp(6), dp(6), dp(6), dp(4))
    }

    val back = iconButton("◀", "Back") {
      if (booruWebView?.canGoBack() == true) booruWebView?.goBack()
    }
    val forward = iconButton("▶", "Forward") {
      if (booruWebView?.canGoForward() == true) booruWebView?.goForward()
    }
    val reload = iconButton("↻", "Reload") {
      booruWebView?.reload()
    }

    val urlView = TextView(activity).apply {
      setTextColor(COLOR_MUTED)
      setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
      typeface = Typeface.MONOSPACE
      maxLines = 1
      ellipsize = android.text.TextUtils.TruncateAt.END
      background = roundedBg(COLOR_BG, radiusDp = 5)
      setPadding(dp(8), dp(5), dp(8), dp(5))
    }

    val close = iconButton("✕", "Close") { dialog?.hide() }

    navBar.addView(back)
    navBar.addView(forward)
    navBar.addView(reload)
    navBar.addView(
      urlView,
      LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f).apply {
        marginStart = dp(4)
        marginEnd = dp(4)
      },
    )
    navBar.addView(close)

    // Second row with evenly weighted site buttons so they never squish or wrap on narrow phone screens
    val danTab = siteTab("Danbooru", DANBOORU_HOME)
    val gelTab = siteTab("Gelbooru", GELBOORU_HOME)
    val nhTab = siteTab("nhentai", NHENTAI_HOME)
    val siteBar = LinearLayout(activity).apply {
      orientation = LinearLayout.HORIZONTAL
      gravity = Gravity.CENTER_VERTICAL
      setBackgroundColor(COLOR_CARD)
      setPadding(dp(8), dp(2), dp(8), dp(6))
      addView(danTab, LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f).apply {
        marginEnd = dp(6)
      })
      addView(gelTab, LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f).apply {
        marginEnd = dp(6)
      })
      addView(nhTab, LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f))
    }

    val topDivider = View(activity).apply { setBackgroundColor(COLOR_BORDER) }

    val progress = ProgressBar(activity, null, android.R.attr.progressBarStyleHorizontal).apply {
      max = 100
      visibility = View.INVISIBLE
      progressDrawable.setTint(COLOR_PRIMARY)
    }

    val webContainer = FrameLayout(activity)
    val webView = WebView(activity).apply {
      settings.javaScriptEnabled = true
      settings.domStorageEnabled = true
      settings.useWideViewPort = true
      settings.loadWithOverviewMode = true
      settings.builtInZoomControls = true
      settings.displayZoomControls = false
      // Intercept window.open / target="_blank" so ad popups can't hijack the view
      settings.setSupportMultipleWindows(true)
      val wv = this
      CookieManager.getInstance().apply {
        setAcceptCookie(true)
        setAcceptThirdPartyCookies(wv, true)
      }
      webViewClient = object : WebViewClient() {
        override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
          // Block top-level ad redirects to external domains while allowing booru hosts and Cloudflare challenges
          if (request.isForMainFrame && !isAllowedNavigation(request.url)) return true
          val scheme = request.url.scheme?.lowercase()
          return scheme != "http" && scheme != "https"
        }

        override fun onPageStarted(view: WebView, url: String?, favicon: android.graphics.Bitmap?) {
          if (!url.isNullOrBlank()) currentUrl = url
          updateUi()
        }

        override fun onPageFinished(view: WebView, url: String?) {
          if (!url.isNullOrBlank()) currentUrl = url
          updateUi()
        }

        override fun doUpdateVisitedHistory(view: WebView, url: String?, isReload: Boolean) {
          if (!url.isNullOrBlank()) currentUrl = url
          updateUi()
        }
      }
      webChromeClient = object : WebChromeClient() {
        override fun onProgressChanged(view: WebView, newProgress: Int) {
          progress.progress = newProgress
          progress.visibility = if (newProgress in 1..99) View.VISIBLE else View.INVISIBLE
        }

        // Drop popunder/ad windows; only follow in-app if a link targets an allowed booru site
        override fun onCreateWindow(
          view: WebView,
          isDialog: Boolean,
          isUserGesture: Boolean,
          resultMsg: android.os.Message?,
        ): Boolean {
          val target = view.hitTestResult.extra
          if (!target.isNullOrBlank()) {
            val uri = try { Uri.parse(target) } catch (_: Exception) { null }
            if (uri != null && isBooruHost(uri.host?.lowercase())) {
              view.loadUrl(target)
            }
          }
          return false
        }
      }
    }
    webContainer.addView(
      webView,
      FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT),
    )

    val bottomDivider = View(activity).apply { setBackgroundColor(COLOR_BORDER) }

    val bottomBar = LinearLayout(activity).apply {
      orientation = LinearLayout.HORIZONTAL
      gravity = Gravity.CENTER_VERTICAL
      setBackgroundColor(COLOR_CARD)
      setPadding(dp(12), dp(8), dp(12), dp(8))
    }

    val status = TextView(activity).apply {
      setTextColor(COLOR_MUTED)
      setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
      maxLines = 1
      ellipsize = android.text.TextUtils.TruncateAt.END
    }

    val useTags = TextView(activity).apply {
      text = "Use tags"
      setTextSize(TypedValue.COMPLEX_UNIT_SP, 14f)
      typeface = Typeface.DEFAULT_BOLD
      gravity = Gravity.CENTER
      maxLines = 1
      setPadding(dp(16), dp(9), dp(16), dp(9))
      setOnClickListener { extractAndSendTags() }
    }

    bottomBar.addView(
      status,
      LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f).apply { marginEnd = dp(10) },
    )
    bottomBar.addView(useTags)

    root.addView(navBar, LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT))
    root.addView(siteBar, LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT))
    root.addView(topDivider, LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, dp(1)))
    root.addView(progress, LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, dp(2)))
    root.addView(webContainer, LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, 0, 1f))
    root.addView(bottomDivider, LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, dp(1)))
    root.addView(bottomBar, LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT))

    val d = Dialog(activity, android.R.style.Theme_Black_NoTitleBar).apply {
      setContentView(root)
      setCancelable(true)
      window?.let { win ->
        win.setLayout(WindowManager.LayoutParams.MATCH_PARENT, WindowManager.LayoutParams.MATCH_PARENT)
        win.setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE)
        WindowCompat.setDecorFitsSystemWindows(win, false)
      }
      setOnKeyListener { _, keyCode, event ->
        if (keyCode == KeyEvent.KEYCODE_BACK && event.action == KeyEvent.ACTION_UP) {
          if (webView.canGoBack()) webView.goBack() else hide()
          true
        } else {
          false
        }
      }
    }

    ViewCompat.setOnApplyWindowInsetsListener(root) { view, insets ->
      val bars = insets.getInsets(
        WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout() or WindowInsetsCompat.Type.ime(),
      )
      view.setPadding(bars.left, bars.top, bars.right, bars.bottom)
      WindowInsetsCompat.CONSUMED
    }

    dialog = d
    booruWebView = webView
    backButton = back
    forwardButton = forward
    danbooruTab = danTab
    gelbooruTab = gelTab
    nhentaiTab = nhTab
    urlLabel = urlView
    statusLabel = status
    useTagsButton = useTags
    progressBar = progress

    currentUrl = initialUrl
    d.show()
    updateUi()
    webView.loadUrl(initialUrl)
  }

  private fun hostMatches(host: String?, domain: String): Boolean =
    host != null && (host == domain || host.endsWith(".$domain"))

  private fun isBooruHost(host: String?): Boolean =
    hostMatches(host, "donmai.us") || hostMatches(host, "gelbooru.com") || hostMatches(host, "nhentai.net")

  private fun isAllowedNavigation(uri: Uri): Boolean {
    val scheme = uri.scheme?.lowercase() ?: return false
    if (scheme == "about" || scheme == "blob" || scheme == "data") return true
    if (scheme != "http" && scheme != "https") return false
    val host = uri.host?.lowercase()
    return isBooruHost(host) ||
      hostMatches(host, "challenges.cloudflare.com") ||
      hostMatches(host, "hcaptcha.com") ||
      hostMatches(host, "recaptcha.net")
  }

  private fun parsePost(url: String): BooruPost? {
    val uri = try { Uri.parse(url) } catch (_: Exception) { return null }
    val host = uri.host?.lowercase() ?: return null
    if (host == "donmai.us" || host.endsWith(".donmai.us")) {
      val segments = uri.pathSegments
      if (segments.size == 2 && segments[0] == "posts" && segments[1].all { it.isDigit() } && segments[1].isNotEmpty()) {
        return BooruPost("Danbooru", segments[1])
      }
    }
    if (host == "gelbooru.com" || host.endsWith(".gelbooru.com")) {
      val page = uri.getQueryParameter("page")
      val s = uri.getQueryParameter("s")
      val id = uri.getQueryParameter("id")
      if (page == "post" && s == "view" && !id.isNullOrEmpty() && id.all { it.isDigit() }) {
        return BooruPost("Gelbooru", id)
      }
    }
    if (host == "nhentai.net" || host.endsWith(".nhentai.net")) {
      val segments = uri.pathSegments
      if (segments.size in 2..3 && segments[0] == "g" && segments[1].isNotEmpty() && segments[1].all { it.isDigit() }) {
        if (segments.size == 2 || (segments[2].isNotEmpty() && segments[2].all { it.isDigit() })) {
          return BooruPost("nhentai", segments[1])
        }
      }
    }
    return null
  }

  private fun displayUrl(url: String): String {
    val uri = try { Uri.parse(url) } catch (_: Exception) { return url }
    val host = uri.host ?: return url
    val path = uri.path ?: ""
    val query = uri.query?.let { "?$it" } ?: ""
    return "$host$path$query"
  }

  private fun activeSite(url: String): String? {
    val host = try { Uri.parse(url).host?.lowercase() } catch (_: Exception) { null } ?: return null
    return when {
      host == "donmai.us" || host.endsWith(".donmai.us") -> "danbooru"
      host == "gelbooru.com" || host.endsWith(".gelbooru.com") -> "gelbooru"
      host == "nhentai.net" || host.endsWith(".nhentai.net") -> "nhentai"
      else -> null
    }
  }

  private fun updateUi() {
    val webView = booruWebView
    val post = parsePost(currentUrl)
    val site = activeSite(currentUrl)

    backButton?.alpha = if (webView?.canGoBack() == true) 1f else 0.35f
    forwardButton?.alpha = if (webView?.canGoForward() == true) 1f else 0.35f

    styleSiteTab(danbooruTab, site == "danbooru")
    styleSiteTab(gelbooruTab, site == "gelbooru")
    styleSiteTab(nhentaiTab, site == "nhentai")

    urlLabel?.text = displayUrl(currentUrl)
    statusLabel?.text = if (post != null) "${post.site} #${post.postId}" else "Open a Danbooru, Gelbooru or nhentai post"

    val canUse = post != null && !extracting
    useTagsButton?.apply {
      isEnabled = canUse
      text = if (extracting) "Reading…" else "Use tags"
      if (canUse) {
        background = roundedBg(COLOR_PRIMARY, radiusDp = 6)
        setTextColor(COLOR_PRIMARY_FG)
        alpha = 1f
      } else {
        background = roundedBg(COLOR_BORDER, radiusDp = 6)
        setTextColor(COLOR_MUTED)
        alpha = 0.6f
      }
    }
  }

  private fun styleSiteTab(view: TextView?, active: Boolean) {
    view ?: return
    if (active) {
      view.background = roundedBg(COLOR_BORDER, COLOR_PRIMARY, radiusDp = 6)
      view.setTextColor(COLOR_PRIMARY)
    } else {
      view.background = roundedBg(Color.TRANSPARENT, COLOR_BORDER, radiusDp = 6)
      view.setTextColor(COLOR_MUTED)
    }
  }

  private fun extractAndSendTags() {
    val webView = booruWebView ?: return
    if (parsePost(currentUrl) == null || extracting) return
    extracting = true
    updateUi()
    val urlSnapshot = currentUrl
    val siteSnapshot = activeSite(urlSnapshot)
    webView.evaluateJavascript(EXTRACT_TAGS_JS) { raw ->
      extracting = false
      val tagsJson = parseEvaluatedJsonArray(raw)
      if ((tagsJson == null || tagsJson.length() == 0) && siteSnapshot != "nhentai" && siteSnapshot != "danbooru") {
        updateUi()
        Toast.makeText(activity, "No tags found on this page yet", Toast.LENGTH_SHORT).show()
        return@evaluateJavascript
      }
      dialog?.hide()
      updateUi()
      val payload = JSONObject()
        .put("url", urlSnapshot)
        .put("tags", tagsJson ?: JSONArray())
        .toString()
      onTagsExtracted(payload)
    }
  }

  private fun parseEvaluatedJsonArray(raw: String?): JSONArray? {
    if (raw.isNullOrBlank() || raw == "null") return null
    return try {
      val unwrapped = if (raw.startsWith("\"")) JSONObject("{\"v\":$raw}").getString("v") else raw
      JSONArray(unwrapped)
    } catch (_: Exception) {
      null
    }
  }
}
