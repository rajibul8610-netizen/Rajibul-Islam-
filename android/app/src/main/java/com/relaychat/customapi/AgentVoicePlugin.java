package com.relaychat.customapi;

import android.Manifest;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import androidx.core.content.ContextCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.lang.ref.WeakReference;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Locale;

@CapacitorPlugin(
    name = "AgentVoice",
    permissions = {
        @Permission(strings = { Manifest.permission.RECORD_AUDIO }, alias = "microphone"),
        @Permission(strings = { Manifest.permission.POST_NOTIFICATIONS }, alias = "notifications")
    }
)
public class AgentVoicePlugin extends Plugin {

    private static final long SILENCE_SESSION_TIMEOUT_MS = 28_000L;
    private static final List<String> STOP_PHRASES = Arrays.asList(
        "থামো",
        "বন্ধ করো",
        "ভয়েস বন্ধ",
        "ভয়েস বন্ধ",
        "স্টপ",
        "stop voice",
        "stop listening",
        "stop"
    );

    private static WeakReference<AgentVoicePlugin> activePluginRef = new WeakReference<>(null);

    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private SpeechRecognizer speechRecognizer;
    private volatile boolean listening = false;
    private volatile boolean muted = false;
    private String currentLocale = "bn-BD";
    private long lastSpeechActivityAt = 0L;

    @Override
    public void load() {
        super.load();
        activePluginRef = new WeakReference<>(this);
    }

    @Override
    protected void handleOnDestroy() {
        stopInternal("destroy", false);
        super.handleOnDestroy();
    }

    public static void notifyStoppedFromService(String reason) {
        AgentVoicePlugin plugin = activePluginRef.get();
        if (plugin != null) {
            plugin.mainHandler.post(() -> plugin.stopInternal(reason, true));
        }
    }

    @PluginMethod
    public void startListening(PluginCall call) {
        String locale = call.getString("locale", "bn-BD");
        if (locale != null && !locale.trim().isEmpty()) {
            currentLocale = locale.trim();
        }

        if (getPermissionState("microphone") != PermissionState.GRANTED) {
            requestPermissionForAlias("microphone", call, "onMicrophonePermissionResult");
            return;
        }

        if (
            Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
            getPermissionState("notifications") != PermissionState.GRANTED
        ) {
            requestPermissionForAlias("notifications", call, "onNotificationPermissionResult");
            return;
        }

        beginVoiceSession(call);
    }

    @PermissionCallback
    private void onMicrophonePermissionResult(PluginCall call) {
        if (getPermissionState("microphone") != PermissionState.GRANTED) {
            call.reject("Microphone permission is required for Agent Mode live voice commands.");
            return;
        }
        if (
            Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
            getPermissionState("notifications") != PermissionState.GRANTED
        ) {
            requestPermissionForAlias("notifications", call, "onNotificationPermissionResult");
            return;
        }
        beginVoiceSession(call);
    }

    @PermissionCallback
    private void onNotificationPermissionResult(PluginCall call) {
        // Proceed even if user declines optional notification permission on Android 13+
        beginVoiceSession(call);
    }

    private void beginVoiceSession(PluginCall call) {
        mainHandler.post(() -> {
            if (!SpeechRecognizer.isRecognitionAvailable(getContext())) {
                call.reject("Speech recognition service is not available on this device.");
                return;
            }
            listening = true;
            muted = false;
            lastSpeechActivityAt = System.currentTimeMillis();
            startOrUpdateForegroundService(false, "Listening (Agent Mode) · Tap Stop Voice anytime");
            startRecognitionCycle();
            emitVoiceState("listening", null);

            JSObject ret = new JSObject();
            ret.put("started", true);
            call.resolve(ret);
        });
    }

    @PluginMethod
    public void stopListening(PluginCall call) {
        String reason = call.getString("reason", "user");
        mainHandler.post(() -> {
            stopInternal(reason, true);
            call.resolve();
        });
    }

    @PluginMethod
    public void setMuted(PluginCall call) {
        boolean nextMuted = Boolean.TRUE.equals(call.getBoolean("muted", false));
        mainHandler.post(() -> {
            if (!listening) {
                call.resolve();
                return;
            }
            muted = nextMuted;
            if (muted) {
                destroyRecognizerOnly();
                startOrUpdateForegroundService(true, "Agent Voice muted · Tap Stop Voice to end");
                emitVoiceState("muted", null);
            } else {
                lastSpeechActivityAt = System.currentTimeMillis();
                startOrUpdateForegroundService(false, "Listening (Agent Mode) · Tap Stop Voice anytime");
                startRecognitionCycle();
                emitVoiceState("listening", null);
            }
            call.resolve();
        });
    }

    private void startRecognitionCycle() {
        if (!listening || muted) return;
        if (
            ContextCompat.checkSelfPermission(getContext(), Manifest.permission.RECORD_AUDIO)
            != PackageManager.PERMISSION_GRANTED
        ) {
            stopInternal("permission_revoked", true);
            return;
        }

        destroyRecognizerOnly();
        speechRecognizer = SpeechRecognizer.createSpeechRecognizer(getContext());
        speechRecognizer.setRecognitionListener(new RecognitionListener() {
            @Override
            public void onReadyForSpeech(Bundle params) {
                emitVoiceState("listening", null);
            }

            @Override
            public void onBeginningOfSpeech() {
                lastSpeechActivityAt = System.currentTimeMillis();
                startOrUpdateForegroundService(false, "Hearing voice command…");
            }

            @Override
            public void onRmsChanged(float rmsdB) {}

            @Override
            public void onBufferReceived(byte[] buffer) {}

            @Override
            public void onEndOfSpeech() {}

            @Override
            public void onError(int error) {
                if (!listening || muted) return;
                long elapsed = System.currentTimeMillis() - lastSpeechActivityAt;
                if (elapsed >= SILENCE_SESSION_TIMEOUT_MS) {
                    stopInternal("timeout", true);
                    return;
                }
                if (
                    error == SpeechRecognizer.ERROR_NO_MATCH ||
                    error == SpeechRecognizer.ERROR_SPEECH_TIMEOUT
                ) {
                    mainHandler.postDelayed(() -> startRecognitionCycle(), 260L);
                } else {
                    emitVoiceState("error", "Voice recognition error (" + error + ")");
                    mainHandler.postDelayed(() -> startRecognitionCycle(), 900L);
                }
            }

            @Override
            public void onResults(Bundle results) {
                if (!listening) return;
                lastSpeechActivityAt = System.currentTimeMillis();
                ArrayList<String> matches = results != null
                    ? results.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)
                    : null;
                String spoken = (matches != null && !matches.isEmpty()) ? matches.get(0).trim() : "";

                if (!spoken.isEmpty()) {
                    if (isStopPhrase(spoken)) {
                        stopInternal("stop_phrase", true);
                        return;
                    }
                    JSObject payload = new JSObject();
                    payload.put("text", spoken);
                    notifyListeners("voiceResult", payload);
                }

                if (listening && !muted) {
                    startOrUpdateForegroundService(false, "Listening (Agent Mode) · Tap Stop Voice anytime");
                    mainHandler.postDelayed(() -> startRecognitionCycle(), 350L);
                }
            }

            @Override
            public void onPartialResults(Bundle partialResults) {
                if (!listening || muted) return;
                ArrayList<String> partial = partialResults != null
                    ? partialResults.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)
                    : null;
                String text = (partial != null && !partial.isEmpty()) ? partial.get(0).trim() : "";
                if (!text.isEmpty()) {
                    lastSpeechActivityAt = System.currentTimeMillis();
                    JSObject payload = new JSObject();
                    payload.put("text", text);
                    notifyListeners("voicePartial", payload);
                }
            }

            @Override
            public void onEvent(int eventType, Bundle params) {}
        });

        Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
        intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
        intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, currentLocale);
        intent.putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true);
        intent.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1);
        speechRecognizer.startListening(intent);
    }

    private boolean isStopPhrase(String text) {
        String lower = text.toLowerCase(Locale.ROOT).trim();
        for (String phrase : STOP_PHRASES) {
            if (lower.equals(phrase.toLowerCase(Locale.ROOT)) || lower.contains(phrase.toLowerCase(Locale.ROOT))) {
                return true;
            }
        }
        return false;
    }

    private void destroyRecognizerOnly() {
        if (speechRecognizer != null) {
            try {
                speechRecognizer.cancel();
                speechRecognizer.destroy();
            } catch (Exception ignored) {
                // Ignore cleanup failure
            }
            speechRecognizer = null;
        }
    }

    private void stopInternal(String reason, boolean emitEvents) {
        listening = false;
        muted = false;
        mainHandler.removeCallbacksAndMessages(null);
        destroyRecognizerOnly();

        if (AgentVoiceService.isRunning()) {
            Intent stopIntent = new Intent(getContext(), AgentVoiceService.class);
            stopIntent.setAction(AgentVoiceService.ACTION_STOP_VOICE);
            getContext().startService(stopIntent);
        }

        if (emitEvents) {
            emitVoiceState("idle", null);
            JSObject stoppedPayload = new JSObject();
            stoppedPayload.put("reason", reason);
            notifyListeners("voiceStoppedByUser", stoppedPayload);
        }
    }

    private void startOrUpdateForegroundService(boolean isMuted, String statusText) {
        Intent serviceIntent = new Intent(getContext(), AgentVoiceService.class);
        serviceIntent.setAction(AgentVoiceService.ACTION_START);
        serviceIntent.putExtra(AgentVoiceService.EXTRA_MUTED, isMuted);
        serviceIntent.putExtra(AgentVoiceService.EXTRA_STATUS_TEXT, statusText);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            getContext().startForegroundService(serviceIntent);
        } else {
            getContext().startService(serviceIntent);
        }
    }

    private void emitVoiceState(String status, String error) {
        JSObject payload = new JSObject();
        payload.put("listening", listening);
        payload.put("muted", muted);
        payload.put("status", status);
        if (error != null) {
            payload.put("error", error);
        }
        notifyListeners("voiceState", payload);
    }
}
