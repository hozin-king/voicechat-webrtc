# Kelas yang dicari native lewat JNI tidak boleh dibuang/diganti nama R8.
# org.jni_zero WAJIB: JNI_OnLoad libjingle mencari org/jni_zero/JniInit
# (crash v2.0.1 saat buka aplikasi karena kelas ini terbuang R8).
-keep class id.hozinking.voicechat.MainActivity { *; }
-keep class org.webrtc.** { *; }
-keep class org.jni_zero.** { *; }
-keepattributes Signature,InnerClasses,EnclosingMethod,*Annotation*
-dontwarn **
-dontobfuscate
