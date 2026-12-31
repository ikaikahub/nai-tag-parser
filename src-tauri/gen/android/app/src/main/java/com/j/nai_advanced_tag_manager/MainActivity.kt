package com.j.nai_advanced_tag_manager

import android.content.ClipData
import android.content.ClipboardManager
import android.content.ContentValues
import android.content.pm.PackageManager
import android.net.wifi.WifiManager
import android.os.Build
import android.os.Bundle
import android.os.Environment
import android.provider.MediaStore
import android.view.ActionMode
import android.view.Menu
import android.view.View
import android.webkit.JavascriptInterface
import android.webkit.MimeTypeMap
import android.webkit.WebView
import android.widget.Toast
import androidx.activity.enableEdgeToEdge
import androidx.core.content.FileProvider
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import java.io.File

// Android 17 asks before an app may reach devices on the local network
private const val LOCAL_NETWORK = "android.permission.ACCESS_LOCAL_NETWORK"
private const val LOCAL_NETWORK_REQUEST = 1
// after the WebView's own Copy, Paste and Select all
private const val CREATE_OVERLAY_ORDER = 100

class MainActivity : TauriActivity() {
  private var webView: WebView? = null
  // Wi-Fi drops multicast packets meant for other devices unless an app holds this, and Bonjour runs on multicast
  private var multicastLock: WifiManager.MulticastLock? = null
  private var booruBrowser: BooruBrowser? = null

  override fun onWebViewCreate(webView: WebView) {
    this.webView = webView
    webView.addJavascriptInterface(Bridge(), "BocchiAndroid")
  }

  // what the page calls into, see android.ts
  inner class Bridge {
    @JavascriptInterface
    fun setSyncing(syncing: Boolean) {
      runOnUiThread {
        if (syncing) startSyncing() else stopSyncing()
      }
    }

    @JavascriptInterface
    fun openBooru(url: String) {
      runOnUiThread {
        val browser = booruBrowser ?: BooruBrowser(this@MainActivity) { payloadJson ->
          webView?.evaluateJavascript("dispatchEvent(new CustomEvent('boorutags', { detail: $payloadJson }))", null)
        }.also { booruBrowser = it }
        browser.open(url)
      }
    }

    // the WebView can't put images on the clipboard itself. other apps read it through the FileProvider, which can't
    // reach the app's data, so a copy goes in the cache
    @JavascriptInterface
    fun copyImage(path: String) {
      val folder = File(cacheDir, "clipboard")
      folder.deleteRecursively()
      val copy = File(path).copyTo(File(folder, File(path).name))
      val uri = FileProvider.getUriForFile(this@MainActivity, "$packageName.fileprovider", copy)
      val clipboard = getSystemService(CLIPBOARD_SERVICE) as ClipboardManager
      clipboard.setPrimaryClip(ClipData.newUri(contentResolver, "Image", uri))
    }

    // false when it couldn't be saved
    @JavascriptInterface
    fun saveToGallery(path: String): Boolean {
      // older versions need a storage permission for this
      if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
        runOnUiThread { Toast.makeText(this@MainActivity, "Saving needs Android 10 or newer", Toast.LENGTH_SHORT).show() }
        return false
      }
      val image = File(path)
      val details = ContentValues().apply {
        put(MediaStore.Images.Media.DISPLAY_NAME, image.name)
        put(MediaStore.Images.Media.MIME_TYPE, MimeTypeMap.getSingleton().getMimeTypeFromExtension(image.extension))
        put(MediaStore.Images.Media.RELATIVE_PATH, "${Environment.DIRECTORY_PICTURES}/Bocchi Tagger")
        // hidden from the gallery until it's fully written
        put(MediaStore.Images.Media.IS_PENDING, 1)
      }
      val uri = contentResolver.insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, details) ?: return false
      try {
        contentResolver.openOutputStream(uri)!!.use { output -> image.inputStream().use { it.copyTo(output) } }
      } catch (error: Exception) {
        contentResolver.delete(uri, null, null)
        throw error
      }
      contentResolver.update(uri, ContentValues().apply { put(MediaStore.Images.Media.IS_PENDING, 0) }, null, null)
      return true
    }
  }

  private fun startSyncing() {
    if (multicastLock == null) {
      val wifi = applicationContext.getSystemService(WIFI_SERVICE) as WifiManager
      multicastLock = wifi.createMulticastLock("bocchi-tagger-sync").apply {
        setReferenceCounted(false)
        acquire()
      }
    }
    if (Build.VERSION.SDK_INT >= 37 && checkSelfPermission(LOCAL_NETWORK) != PackageManager.PERMISSION_GRANTED) {
      requestPermissions(arrayOf(LOCAL_NETWORK), LOCAL_NETWORK_REQUEST)
    }
  }

  private fun stopSyncing() {
    multicastLock?.release()
    multicastLock = null
  }

  // selecting text in the page shows Create overlay among Copy and the rest. the page reads the selection itself,
  // see CreateOverlay.svelte, and the toolbar closes once it has
  override fun onActionModeStarted(mode: ActionMode) {
    super.onActionModeStarted(mode)
    mode.menu.add(Menu.NONE, Menu.NONE, CREATE_OVERLAY_ORDER, "Create overlay").setOnMenuItemClickListener {
      webView?.evaluateJavascript("dispatchEvent(new Event('createoverlayfromselection'))") { mode.finish() }
      true
    }
  }

  // sync started before the permission was given, so the page starts it again
  override fun onRequestPermissionsResult(requestCode: Int, permissions: Array<out String>, grantResults: IntArray) {
    super.onRequestPermissionsResult(requestCode, permissions, grantResults)
    if (requestCode == LOCAL_NETWORK_REQUEST && grantResults.firstOrNull() == PackageManager.PERMISSION_GRANTED) {
      webView?.evaluateJavascript("dispatchEvent(new Event('localnetworkgranted'))", null)
    }
  }

  override fun onCreate(savedInstanceState: Bundle?) {
    enableEdgeToEdge()
    super.onCreate(savedInstanceState)
    ViewCompat.setOnApplyWindowInsetsListener(findViewById<View>(android.R.id.content)) { view, insets ->
      val bars = insets.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout())
      view.setPadding(bars.left, bars.top, bars.right, bars.bottom)
      val keyboard = (insets.getInsets(WindowInsetsCompat.Type.ime()).bottom - bars.bottom).coerceAtLeast(0)
      val keyboardCss = keyboard / resources.displayMetrics.density
      webView?.evaluateJavascript("dispatchEvent(new CustomEvent('keyboardinset', { detail: $keyboardCss }))", null)
      WindowInsetsCompat.CONSUMED
    }
  }

  override fun onDestroy() {
    booruBrowser?.destroy()
    booruBrowser = null
    super.onDestroy()
  }
}
