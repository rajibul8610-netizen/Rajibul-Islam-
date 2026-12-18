# BINISTA AI ProGuard / R8 Rules (Release & Play Protect hardened)

-keepattributes *Annotation*,Signature,InnerClasses,EnclosingMethod,SourceFile,LineNumberTable

# Keep Capacitor core, bridge, and plugin reflection entry points
-keep class com.getcapacitor.** { *; }
-keepclassmembers class * {
    @com.getcapacitor.PluginMethod <methods>;
    @com.getcapacitor.annotation.ActivityCallback <methods>;
    @com.getcapacitor.annotation.PermissionCallback <methods>;
}
-keep @com.getcapacitor.annotation.CapacitorPlugin class * { *; }

# Keep BINISTA AI native plugins, accessibility service, and security guard
-keep class com.relaychat.customapi.** { *; }

# Keep Google Play Services Auth & Sign-In classes
-keep class com.google.android.gms.auth.** { *; }
-keep class com.google.android.gms.common.** { *; }
-dontwarn com.google.android.gms.**

# Keep WebView JS interface & JSON serialization
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}
-keep class org.json.** { *; }
