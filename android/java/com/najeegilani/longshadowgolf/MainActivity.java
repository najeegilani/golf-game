package com.najeegilani.longshadowgolf;

import android.app.Activity;
import android.graphics.Insets;
import android.media.AudioManager;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.util.Log;
import android.view.DisplayCutout;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.ConsoleMessage;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.TextView;
import android.window.OnBackInvokedCallback;
import android.window.OnBackInvokedDispatcher;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;

/** One full-screen web view that plays the game from the files inside the app. */
public class MainActivity extends Activity {
  static final String TAG = "LongShadow";
  // Saves live under this address. Changing it would lose every player's progress.
  private static final String HOST = "long-shadow-golf.localhost", HOME = "https://" + HOST + "/index.html";
  private static final long AWAKE_MS = 5 * 60_000;

  private final Handler ui = new Handler(Looper.getMainLooper());
  private FrameLayout root; private WebView web; private View cover; private TextView note; private Haptics haptics;
  private long loadedAt; private int crashes; private boolean shown; private String insets = "0,0,0,0";

  private interface Got { void it(String s); }

  @Override protected void onCreate(Bundle state) {
    super.onCreate(state);
    setVolumeControlStream(AudioManager.STREAM_MUSIC);
    if (Build.VERSION.SDK_INT >= 28) {
      WindowManager.LayoutParams p = getWindow().getAttributes();
      p.layoutInDisplayCutoutMode = Build.VERSION.SDK_INT >= 30 ? WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS : WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
      getWindow().setAttributes(p);
    }
    haptics = new Haptics(this);
    if ((getApplicationInfo().flags & android.content.pm.ApplicationInfo.FLAG_DEBUGGABLE) != 0) WebView.setWebContentsDebuggingEnabled(true); // test builds only
    root = new FrameLayout(this);
    root.setOnApplyWindowInsetsListener(new View.OnApplyWindowInsetsListener() {
      @Override public WindowInsets onApplyWindowInsets(View v, WindowInsets i) { readInsets(i); return i; }
    });
    setContentView(root);
    if (Build.VERSION.SDK_INT >= 33) Back33.register(this);
    makeWeb(false); stayAwake();
  }

  /** Kept apart so that older Android versions never load the newer back-gesture classes. */
  private static final class Back33 {
    static void register(final MainActivity a) {
      a.getOnBackInvokedDispatcher().registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT, new OnBackInvokedCallback() { @Override public void onBackInvoked() { a.back(); } });
    }
  }

  private void makeWeb(boolean safe) {
    root.removeAllViews(); shown = false;
    try { web = new WebView(this); } catch (RuntimeException e) { Log.e(TAG, "no web view", e); web = null; say(R.string.need_webview); return; }
    web.setBackgroundColor(getColor(R.color.dusk));
    WebSettings s = web.getSettings();
    s.setJavaScriptEnabled(true); s.setDomStorageEnabled(true); s.setMediaPlaybackRequiresUserGesture(false);
    s.setAllowFileAccess(false); s.setAllowContentAccess(false); s.setTextZoom(textZoom()); s.setSupportZoom(false);
    web.setOverScrollMode(View.OVER_SCROLL_NEVER); web.setVerticalScrollBarEnabled(false); web.setHorizontalScrollBarEnabled(false);
    web.setHapticFeedbackEnabled(false);
    web.setOnLongClickListener(new View.OnLongClickListener() { @Override public boolean onLongClick(View v) { return true; } });
    web.addJavascriptInterface(haptics, "GolfNative");
    web.addJavascriptInterface(new Updates(this), "GolfApp");
    web.setWebChromeClient(new WebChromeClient() {
      @Override public boolean onConsoleMessage(ConsoleMessage m) { Log.i(TAG, "page: " + m.message() + " @" + m.sourceId() + ":" + m.lineNumber()); return true; }
    });
    web.setWebViewClient(new WebViewClient() {
      @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) { return serve(r); }
      @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { return !HOST.equals(r.getUrl().getHost()); }
      @Override public void onPageFinished(WebView v, String url) { sendInsets(); }
      // Android may stop the page's process to free memory. Start the page again, on the lightest graphics if it keeps happening while playing.
      @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
        boolean crashed = d.didCrash(); Log.w(TAG, "page process gone, crashed=" + crashed);
        root.removeView(v); v.destroy(); if (crashed) crashes++;
        if (crashes > 3) { web = null; say(R.string.need_webview); return true; }
        makeWeb(crashes > 0); hideBars(); return true;
      }
    });
    FrameLayout.LayoutParams full = new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT);
    root.addView(web, full);
    // the opening picture stays up until the game has drawn its first real frame
    cover = new View(this); cover.setBackgroundResource(R.drawable.splash); root.addView(cover, new FrameLayout.LayoutParams(full));
    loadedAt = SystemClock.elapsedRealtime();
    web.loadUrl(HOME + (safe ? "?safe=1" : ""));
    ui.removeCallbacks(watch); ui.postDelayed(watch, 150);
  }

  /** Follows the phone's font size, up to what the menus have room for. */
  private int textZoom() { return Math.max(90, Math.min(130, Math.round(getResources().getConfiguration().fontScale * 100))); }
  @Override public void onConfigurationChanged(android.content.res.Configuration c) { super.onConfigurationChanged(c); if (web != null) web.getSettings().setTextZoom(textZoom()); }

  private WebResourceResponse serve(WebResourceRequest r) {
    // The only address outside the app that the page may reach: the small file that says which version is newest.
    if (Updates.FEED_HOST.equals(r.getUrl().getHost()) && Updates.FEED_PATH.equals(r.getUrl().getPath())) return null;
    Map<String, String> h = new HashMap<>(); h.put("Cache-Control", "no-store");
    String path = r.getUrl().getPath(); if (path == null || path.length() < 2) path = "/index.html";
    if (HOST.equals(r.getUrl().getHost()) && !path.contains("..")) {
      try { String t = type(path); return new WebResourceResponse(t, t.startsWith("text/") ? "utf-8" : null, 200, "OK", h, getAssets().open("game" + path)); }
      catch (IOException e) { if (!path.equals("/favicon.ico")) Log.w(TAG, "missing " + path); }
    }
    return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", h, new ByteArrayInputStream(new byte[0]));
  }

  private static String type(String p) {
    p = p.toLowerCase(Locale.ROOT);
    if (p.endsWith(".html")) return "text/html"; if (p.endsWith(".js")) return "text/javascript"; if (p.endsWith(".css")) return "text/css";
    if (p.endsWith(".woff2")) return "font/woff2"; if (p.endsWith(".json")) return "application/json"; if (p.endsWith(".svg")) return "image/svg+xml";
    if (p.endsWith(".png")) return "image/png"; if (p.endsWith(".jpg")) return "image/jpeg"; if (p.endsWith(".webp")) return "image/webp";
    if (p.endsWith(".wasm")) return "application/wasm"; if (p.endsWith(".ogg")) return "audio/ogg"; if (p.endsWith(".m4a")) return "audio/mp4"; if (p.endsWith(".mp3")) return "audio/mpeg";
    if (p.endsWith(".glb")) return "model/gltf-binary"; if (p.endsWith(".ktx2")) return "image/ktx2"; if (p.endsWith(".md") || p.endsWith(".txt")) return "text/plain";
    return "text/plain";
  }

  private final Runnable watch = new Runnable() { @Override public void run() {
    ask("window.__game && window.__game.ready ? 'yes' : null", new Got() { @Override public void it(String s) {
      long t = SystemClock.elapsedRealtime() - loadedAt;
      if (s != null) { Log.i(TAG, "started in " + t + " ms"); reveal(); }
      else { if (t > 60_000 && note == null) say(R.string.need_webview); ui.postDelayed(watch, 150); }
    } });
  } };

  private void reveal() {
    if (shown) return; shown = true; sendInsets();
    if (note != null) { root.removeView(note); note = null; }
    final View c = cover; cover = null; if (c == null) return;
    c.animate().alpha(0f).setDuration(420).withEndAction(new Runnable() { @Override public void run() { root.removeView(c); } });
  }

  private void say(int text) {
    if (note != null) root.removeView(note);
    note = new TextView(this); note.setText(text); note.setTextColor(0xfff4ecd8); note.setTextSize(17); note.setGravity(Gravity.CENTER_HORIZONTAL);
    int p = Math.round(32 * getResources().getDisplayMetrics().density); note.setPadding(p, p, p, p * 3);
    root.addView(note, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.BOTTOM));
  }

  private void ask(String js, final Got g) {
    if (web == null) { g.it(null); return; }
    web.evaluateJavascript(js, new ValueCallback<String>() { @Override public void onReceiveValue(String v) { g.it(v == null || v.equals("null") ? null : v.replace("\"", "")); } });
  }

  /** The page decides what Back means. When it has nothing to close, the app goes to the background. */
  void back() {
    if (!shown) { moveTaskToBack(true); return; }
    ask("(function(){try{return window.__game.back()?'ok':null}catch(e){console.error(e);return null}})()", new Got() { @Override public void it(String s) { if (s == null) moveTaskToBack(true); } });
  }
  @Override public void onBackPressed() { back(); }

  private void readInsets(WindowInsets i) {
    int l = 0, t = 0, r = 0, b = 0;
    if (Build.VERSION.SDK_INT >= 30) {
      Insets c = i.getInsets(WindowInsets.Type.displayCutout()), g = i.getInsets(WindowInsets.Type.mandatorySystemGestures());
      l = c.left; t = c.top; r = c.right; b = Math.max(c.bottom, g.bottom / 2);
    } else if (Build.VERSION.SDK_INT >= 28) {
      DisplayCutout c = i.getDisplayCutout(); if (c != null) { l = c.getSafeInsetLeft(); t = c.getSafeInsetTop(); r = c.getSafeInsetRight(); b = c.getSafeInsetBottom(); }
    }
    float d = getResources().getDisplayMetrics().density;
    insets = Math.round(t / d) + "," + Math.round(r / d) + "," + Math.round(b / d) + "," + Math.round(l / d); sendInsets();
  }
  private void sendInsets() {
    if (web == null) return;
    web.evaluateJavascript("(function(a){if(!document.documentElement)return;['--sat','--sar','--sab','--sal'].forEach(function(k,i){document.documentElement.style.setProperty(k,a[i]+'px')});window.dispatchEvent(new Event('safearea'))})([" + insets + "])", null);
  }

  private void hideBars() {
    View d = getWindow().getDecorView();
    if (Build.VERSION.SDK_INT >= 30) {
      getWindow().setDecorFitsSystemWindows(false); WindowInsetsController c = d.getWindowInsetsController();
      if (c != null) { c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE); c.hide(WindowInsets.Type.systemBars()); }
    } else d.setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
  }

  /** The screen stays on while someone is playing, and may sleep again five minutes after the last touch. */
  private final Runnable drowsy = new Runnable() { @Override public void run() { awake = false; getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); } };
  private boolean awake;
  private void stayAwake() { if (!awake) { awake = true; getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); } ui.removeCallbacks(drowsy); ui.postDelayed(drowsy, AWAKE_MS); }
  @Override public boolean dispatchTouchEvent(MotionEvent e) { if (e.getActionMasked() == MotionEvent.ACTION_DOWN) stayAwake(); return super.dispatchTouchEvent(e); }

  @Override public void onWindowFocusChanged(boolean has) { super.onWindowFocusChanged(has); if (has) hideBars(); }
  @Override protected void onPause() {
    super.onPause(); haptics.stop();
    if (web != null) { web.evaluateJavascript("try{window.__game.pause()}catch(e){}", null); web.onPause(); }
  }
  @Override protected void onResume() {
    super.onResume(); hideBars(); stayAwake();
    if (web != null) { web.onResume(); web.evaluateJavascript("try{window.__game.resume()}catch(e){}", null); }
  }
  @Override protected void onDestroy() { ui.removeCallbacksAndMessages(null); if (web != null) web.destroy(); super.onDestroy(); }
}
