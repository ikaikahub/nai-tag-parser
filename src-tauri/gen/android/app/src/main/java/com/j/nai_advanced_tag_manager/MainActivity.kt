package com.j.nai_advanced_tag_manager

import android.content.pm.PackageManager
import android.net.wifi.WifiManager
import android.os.Build
import android.os.Bundle
import android.view.ActionMode
import android.view.Menu
import android.view.View
import android.webkit.JavascriptInterface
import android.webkit.WebView
import androidx.activity.enableEdgeToEdge
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat

// Android 17 asks before an app may reach devices on the local network
private const val LOCAL_NETWORK = "android.permission.ACCESS_LOCAL_NETWORK"
private const val LOCAL_NETWORK_REQUEST = 1
// after the WebView's own Copy, Paste and Select all
private const val CREATE_OVERLAY_ORDER = 100

class MainActivity : TauriActivity() {
  private var webView: WebView? = null
  // Wi-Fi drops multicast packets meant for other devices unless an app holds this, and Bonjour runs on multicast
  private var multicastLock: WifiManager.MulticastLock? = null

  override fun onWebViewCreate(webView: WebView) {
    this.webView = webView
    webView.addJavascriptInterface(SyncBridge(), "BocchiAndroid")
  }

  // the page calls these as sync is turned on and off, see sync.svelte.ts
  inner class SyncBridge {
    @JavascriptInterface
    fun setSyncing(syncing: Boolean) {
      runOnUiThread {
        if (syncing) startSyncing() else stopSyncing()
      }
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
}
