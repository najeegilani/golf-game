package com.najeegilani.longshadowgolf;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.webkit.JavascriptInterface;

/** For the page (window.GolfApp): which version this is, and a way to open the download of a newer one in the browser. */
final class Updates {
  static final String FEED_HOST = "raw.githubusercontent.com", FEED_PATH = "/najeegilani/golf-game/main/downloads/latest.json";
  private static final String DOWNLOADS = "https://github.com/najeegilani/golf-game/";
  private final Activity a;
  Updates(Activity a) { this.a = a; }

  @JavascriptInterface public int code() {
    try { android.content.pm.PackageInfo p = a.getPackageManager().getPackageInfo(a.getPackageName(), 0); return Build.VERSION.SDK_INT >= 28 ? (int) p.getLongVersionCode() : p.versionCode; }
    catch (Exception e) { return 0; }
  }
  @JavascriptInterface public String name() {
    try { return a.getPackageManager().getPackageInfo(a.getPackageName(), 0).versionName; } catch (Exception e) { return ""; }
  }
  /** Opens only links into this game's own GitHub page. */
  @JavascriptInterface public boolean open(final String url) {
    if (url == null || !url.startsWith(DOWNLOADS)) return false;
    a.runOnUiThread(new Runnable() { @Override public void run() {
      try { a.startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); } catch (Exception e) { android.util.Log.w(MainActivity.TAG, "no browser", e); }
    } });
    return true;
  }
}
