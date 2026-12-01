package com.aenrox.liquidsort

import android.annotation.SuppressLint
import android.content.Context
import android.graphics.Color as AndroidColor
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import android.view.HapticFeedbackConstants
import android.view.View
import android.view.ViewGroup
import android.webkit.JavascriptInterface
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.activity.OnBackPressedCallback
import androidx.activity.SystemBarStyle
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeOut
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.scale
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import kotlinx.coroutines.delay

class MainActivity : ComponentActivity() {

  private val localHost = "appassets.androidplatform.net"
  private val gameUrl = "https://appassets.androidplatform.net/index.html"
  private var webViewRef: WebView? = null
  private var lastBackPressMs = 0L
  private var showSplash by mutableStateOf(true)
  private val mainHandler = Handler(Looper.getMainLooper())

  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)

    enableEdgeToEdge(
      statusBarStyle = SystemBarStyle.dark(AndroidColor.parseColor("#060916")),
      navigationBarStyle = SystemBarStyle.dark(AndroidColor.parseColor("#040610"))
    )

    setupBackHandler()

    setContent {
      LaunchedEffect(Unit) {
        delay(1400)
        showSplash = false
      }

      LiquidSortShell(
        showSplash = showSplash,
        onCreateWebView = { createConfiguredWebView() }
      )
    }
  }

  private fun setupBackHandler() {
    onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
      override fun handleOnBackPressed() {
        val wv = webViewRef
        if (wv == null) {
          finish()
          return
        }
        wv.evaluateJavascript("(function(){ return window.handleNativeBack ? window.handleNativeBack() : false; })()") { result ->
          if (result == "true") return@evaluateJavascript
          val now = System.currentTimeMillis()
          if (now - lastBackPressMs < 2000) {
            finish()
          } else {
            lastBackPressMs = now
            Toast.makeText(this@MainActivity, "Press back again to exit LIQUID SORT", Toast.LENGTH_SHORT).show()
          }
        }
      }
    })
  }

  @SuppressLint("SetJavaScriptEnabled")
  private fun createConfiguredWebView(): WebView {
    val wv = WebView(this).apply {
      layoutParams = ViewGroup.LayoutParams(
        ViewGroup.LayoutParams.MATCH_PARENT,
        ViewGroup.LayoutParams.MATCH_PARENT
      )
      setBackgroundColor(AndroidColor.parseColor("#060916"))
      overScrollMode = View.OVER_SCROLL_NEVER
      isVerticalScrollBarEnabled = false
      isHorizontalScrollBarEnabled = false
      setLayerType(View.LAYER_TYPE_HARDWARE, null)
    }

    with(wv.settings) {
      javaScriptEnabled = true
      domStorageEnabled = true
      allowFileAccess = true
      allowContentAccess = true
      loadWithOverviewMode = true
      useWideViewPort = true
      setSupportZoom(false)
      builtInZoomControls = false
      displayZoomControls = false
      mediaPlaybackRequiresUserGesture = false
      cacheMode = WebSettings.LOAD_NO_CACHE
    }
    wv.clearCache(true)

    wv.addJavascriptInterface(AenroxBridge(wv), "AenroxBridge")

    wv.webViewClient = object : WebViewClient() {
      override fun shouldInterceptRequest(
        view: WebView?,
        request: WebResourceRequest?
      ): WebResourceResponse? {
        if (request?.url?.host == localHost) {
          val rawPath = (request.url.path ?: "/index.html").trimStart('/').ifEmpty { "index.html" }
          val (mime, encoding) = when {
            rawPath.endsWith(".html", true) -> "text/html" to "UTF-8"
            rawPath.endsWith(".js", true) -> "application/javascript" to "UTF-8"
            rawPath.endsWith(".css", true) -> "text/css" to "UTF-8"
            rawPath.endsWith(".json", true) -> "application/json" to "UTF-8"
            rawPath.endsWith(".svg", true) -> "image/svg+xml" to "UTF-8"
            rawPath.endsWith(".png", true) -> "image/png" to null
            rawPath.endsWith(".jpg", true) || rawPath.endsWith(".jpeg", true) -> "image/jpeg" to null
            rawPath.endsWith(".webp", true) -> "image/webp" to null
            rawPath.endsWith(".mp3", true) -> "audio/mpeg" to null
            else -> "application/octet-stream" to null
          }
          return try {
            val stream = assets.open(rawPath)
            WebResourceResponse(
              mime,
              encoding,
              200,
              "OK",
              mapOf(
                "Access-Control-Allow-Origin" to "*",
                "Cache-Control" to "no-cache"
              ),
              stream
            )
          } catch (_: Exception) {
            WebResourceResponse(
              "text/plain",
              "UTF-8",
              404,
              "Not Found",
              emptyMap(),
              "".byteInputStream()
            )
          }
        }
        return super.shouldInterceptRequest(view, request)
      }

      override fun onPageFinished(view: WebView?, url: String?) {
        super.onPageFinished(view, url)
        mainHandler.postDelayed({ showSplash = false }, 220)
      }
    }

    wv.webChromeClient = WebChromeClient()

    webViewRef = wv
    wv.loadUrl(gameUrl)
    return wv
  }

  private fun performVibrate(durationMs: Long, amplitude: Int = 140) {
    try {
      val clamped = durationMs.coerceIn(5L, 200L)
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
        val vm = getSystemService(Context.VIBRATOR_MANAGER_SERVICE) as? VibratorManager
        vm?.defaultVibrator?.vibrate(
          VibrationEffect.createOneShot(clamped, amplitude.coerceIn(1, 255))
        )
      } else {
        @Suppress("DEPRECATION")
        val v = getSystemService(Context.VIBRATOR_SERVICE) as? Vibrator
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
          v?.vibrate(VibrationEffect.createOneShot(clamped, amplitude.coerceIn(1, 255)))
        } else {
          @Suppress("DEPRECATION")
          v?.vibrate(clamped)
        }
      }
    } catch (_: Exception) {
      webViewRef?.performHapticFeedback(HapticFeedbackConstants.VIRTUAL_KEY)
    }
  }

  inner class AenroxBridge(private val webView: WebView) {
    @JavascriptInterface
    fun vibrate(durationMs: Int) {
      runOnUiThread { performVibrate(durationMs.toLong(), 145) }
    }

    @JavascriptInterface
    fun hapticTap() {
      runOnUiThread {
        webView.performHapticFeedback(HapticFeedbackConstants.CLOCK_TICK)
      }
    }

    @JavascriptInterface
    fun hapticMatch() {
      runOnUiThread { performVibrate(18L, 120) }
    }

    @JavascriptInterface
    fun hapticCombo() {
      runOnUiThread { performVibrate(38L, 200) }
    }

    @JavascriptInterface
    fun hapticWin() {
      runOnUiThread { performVibrate(75L, 255) }
    }

    @JavascriptInterface
    fun saveState(key: String, value: String) {
      try {
        val prefs = getSharedPreferences("liquidsort_prefs", Context.MODE_PRIVATE)
        prefs.edit().putString(key, value).apply()
      } catch (_: Exception) {}
    }

    @JavascriptInterface
    fun loadState(key: String): String {
      return try {
        val prefs = getSharedPreferences("liquidsort_prefs", Context.MODE_PRIVATE)
        prefs.getString(key, "") ?: ""
      } catch (_: Exception) {
        ""
      }
    }
  }

  override fun onPause() {
    super.onPause()
    webViewRef?.evaluateJavascript("if(window.onAppPause) window.onAppPause();", null)
  }

  override fun onResume() {
    super.onResume()
    webViewRef?.evaluateJavascript("if(window.onAppResume) window.onAppResume();", null)
  }

  override fun onDestroy() {
    webViewRef?.destroy()
    super.onDestroy()
  }
}

@Composable
private fun LiquidSortShell(
  showSplash: Boolean,
  onCreateWebView: () -> WebView
) {
  val infiniteTransition = rememberInfiniteTransition(label = "splashPulse")
  val pulse by infiniteTransition.animateFloat(
    initialValue = 0.96f,
    targetValue = 1.05f,
    animationSpec = infiniteRepeatable(
      animation = tween(durationMillis = 800),
      repeatMode = RepeatMode.Reverse
    ),
    label = "iconScale"
  )

  Box(
    modifier = Modifier
      .fillMaxSize()
      .background(Color(0xFF060916))
      .windowInsetsPadding(WindowInsets.safeDrawing)
  ) {
    AndroidView(
      factory = { onCreateWebView() },
      modifier = Modifier
        .fillMaxSize()
        .background(Color(0xFF060916))
    )

    AnimatedVisibility(
      visible = showSplash,
      exit = fadeOut()
    ) {
      Box(
        modifier = Modifier
          .fillMaxSize()
          .background(
            Brush.verticalGradient(
              colors = listOf(Color(0xFF040610), Color(0xFF0D1433), Color(0xFF1A0F3B))
            )
          ),
        contentAlignment = Alignment.Center
      ) {
        Column(
          horizontalAlignment = Alignment.CenterHorizontally,
          verticalArrangement = Arrangement.Center,
          modifier = Modifier.padding(24.dp)
        ) {
          Text(
            text = "DEVELOPED BY",
            color = Color(0xFF8EA4CC),
            fontSize = 10.sp,
            fontWeight = FontWeight.Bold,
            letterSpacing = 3.sp
          )
          Spacer(modifier = Modifier.height(4.dp))
          Text(
            text = "AENROX STUDIOS",
            color = Color(0xFF00E5FF),
            fontSize = 16.sp,
            fontWeight = FontWeight.ExtraBold,
            letterSpacing = 3.6.sp
          )
          Spacer(modifier = Modifier.height(22.dp))
          Image(
            painter = painterResource(id = R.drawable.splash_logo),
            contentDescription = "LIQUID SORT",
            contentScale = ContentScale.Crop,
            modifier = Modifier
              .size(124.dp)
              .scale(pulse)
              .clip(RoundedCornerShape(28.dp))
              .border(2.5.dp, Color(0xFFE040FB), RoundedCornerShape(28.dp))
          )
          Spacer(modifier = Modifier.height(18.dp))
          Text(
            text = "LIQUID SORT",
            color = Color.White,
            fontSize = 32.sp,
            fontWeight = FontWeight.ExtraBold,
            letterSpacing = 3.sp
          )
          Spacer(modifier = Modifier.height(6.dp))
          Text(
            text = "SORT · POUR · SOLVE",
            color = Color(0xFFCBE2FF),
            fontSize = 11.sp,
            fontWeight = FontWeight.Bold,
            letterSpacing = 2.4.sp
          )
          Spacer(modifier = Modifier.height(26.dp))
          CircularProgressIndicator(
            modifier = Modifier.size(28.dp),
            color = Color(0xFF00E5FF),
            strokeWidth = 3.dp
          )
        }
      }
    }
  }
}
