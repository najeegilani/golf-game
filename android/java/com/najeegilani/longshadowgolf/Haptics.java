package com.najeegilani.longshadowgolf;

import android.content.Context;
import android.os.Build;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.webkit.JavascriptInterface;

/** The phone's vibration motor, for the page (window.GolfNative). Falls back to simpler patterns on simpler motors. */
final class Haptics {
  private final Vibrator v; private final boolean amp, prim;

  Haptics(Context c) {
    v = (Vibrator) c.getSystemService(Context.VIBRATOR_SERVICE);
    boolean has = v != null && v.hasVibrator(); amp = has && v.hasAmplitudeControl();
    prim = has && Build.VERSION.SDK_INT >= 30 && v.areAllPrimitivesSupported(VibrationEffect.Composition.PRIMITIVE_CLICK, VibrationEffect.Composition.PRIMITIVE_TICK);
  }

  /** 0 no motor, 1 on/off only, 2 variable strength, 3 crisp clicks as well. */
  @JavascriptInterface public int level() { return v == null || !v.hasVibrator() ? 0 : prim ? 3 : amp ? 2 : 1; }

  /** steps: "ms:strength,ms:strength,..." with strength 0 to 1; 0 is a pause. */
  @JavascriptInterface public void pattern(String steps) {
    if (level() == 0) return;
    try {
      String[] p = steps.split(","); int n = Math.min(p.length, 60); long[] t = new long[n]; int[] a = new int[n]; long sum = 0;
      for (int i = 0; i < n; i++) {
        String[] q = p[i].split(":"); float k = Math.max(0, Math.min(1, Float.parseFloat(q[1])));
        t[i] = Math.max(0, Math.min(400, Long.parseLong(q[0]))); a[i] = k <= 0 ? 0 : Math.max(1, Math.round(k * 255));
        if (!amp && a[i] > 0) { t[i] = Math.max(8, Math.round(t[i] * (0.4f + 0.6f * k))); a[i] = 255; }
        sum += t[i];
      }
      if (sum > 0) v.vibrate(VibrationEffect.createWaveform(t, a, -1));
    } catch (RuntimeException e) { android.util.Log.w(MainActivity.TAG, "bad pattern " + steps, e); }
  }

  /** One short, sharp click (or a lighter tick), strength 0 to 1. */
  @JavascriptInterface public void click(double k, boolean light) {
    if (level() == 0) return; float s = (float) Math.max(0.05, Math.min(1, k));
    if (Build.VERSION.SDK_INT >= 30 && prim) V30.click(v, s, light);
    else pattern((light ? 9 : 16) + ":" + s);
  }

  private static final class V30 {
    static void click(Vibrator v, float s, boolean light) {
      v.vibrate(VibrationEffect.startComposition().addPrimitive(light ? VibrationEffect.Composition.PRIMITIVE_TICK : VibrationEffect.Composition.PRIMITIVE_CLICK, s).compose());
    }
  }

  @JavascriptInterface public void stop() { if (v != null) v.cancel(); }
}
