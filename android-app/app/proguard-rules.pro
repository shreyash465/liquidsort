# Keep AenroxBridge methods intact
-keepclassmembers class com.aenrox.overswarm.MainActivity$AenroxBridge {
  @android.webkit.JavascriptInterface <methods>;
}
