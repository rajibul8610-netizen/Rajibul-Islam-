package com.relaychat.customapi;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import androidx.core.app.NotificationCompat;

public class AgentVoiceService extends Service {

    public static final String CHANNEL_ID = "binista_agent_voice";
    public static final int NOTIFICATION_ID = 4108;

    public static final String ACTION_START = "com.relaychat.customapi.action.START_VOICE";
    public static final String ACTION_UPDATE = "com.relaychat.customapi.action.UPDATE_VOICE";
    public static final String ACTION_STOP_VOICE = "com.relaychat.customapi.action.STOP_VOICE";
    public static final String EXTRA_MUTED = "extra_muted";
    public static final String EXTRA_STATUS_TEXT = "extra_status_text";

    private static final long SILENCE_TIMEOUT_MS = 28_000L;

    private static volatile boolean running = false;
    private final Handler timeoutHandler = new Handler(Looper.getMainLooper());
    private final Runnable silenceTimeoutTask = () -> {
        AgentVoicePlugin.notifyStoppedFromService("timeout");
        stopServiceCleanly();
    };

    public static boolean isRunning() {
        return running;
    }

    @Override
    public void onCreate() {
        super.onCreate();
        ensureNotificationChannel();
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        String action = intent != null ? intent.getAction() : ACTION_START;

        if (ACTION_STOP_VOICE.equals(action)) {
            AgentVoicePlugin.notifyStoppedFromService("notification");
            stopServiceCleanly();
            return START_NOT_STICKY;
        }

        boolean muted = intent != null && intent.getBooleanExtra(EXTRA_MUTED, false);
        String statusText = intent != null ? intent.getStringExtra(EXTRA_STATUS_TEXT) : null;
        if (statusText == null || statusText.trim().isEmpty()) {
            statusText = muted
                ? "Agent Voice muted · Tap Stop Voice to end"
                : "Listening (Agent Mode) · Tap Stop Voice anytime";
        }

        running = true;
        Notification notification = buildNotification(statusText);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            startForeground(
                NOTIFICATION_ID,
                notification,
                ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE
            );
        } else {
            startForeground(NOTIFICATION_ID, notification);
        }

        resetSilenceTimer();
        return START_NOT_STICKY;
    }

    @Override
    public void onDestroy() {
        running = false;
        timeoutHandler.removeCallbacks(silenceTimeoutTask);
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    private void resetSilenceTimer() {
        timeoutHandler.removeCallbacks(silenceTimeoutTask);
        timeoutHandler.postDelayed(silenceTimeoutTask, SILENCE_TIMEOUT_MS);
    }

    private void stopServiceCleanly() {
        running = false;
        timeoutHandler.removeCallbacks(silenceTimeoutTask);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
            stopForeground(STOP_FOREGROUND_REMOVE);
        } else {
            stopForeground(true);
        }
        stopSelf();
    }

    private void ensureNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationManager nm = getSystemService(NotificationManager.class);
            if (nm == null) return;
            NotificationChannel existing = nm.getNotificationChannel(CHANNEL_ID);
            if (existing == null) {
                NotificationChannel channel = new NotificationChannel(
                    CHANNEL_ID,
                    "BINISTA AI Agent Voice",
                    NotificationManager.IMPORTANCE_LOW
                );
                channel.setDescription("Active Agent Mode voice command session indicator with 1-tap Stop control.");
                channel.setShowBadge(false);
                nm.createNotificationChannel(channel);
            }
        }
    }

    private Notification buildNotification(String statusText) {
        Intent openAppIntent = new Intent(this, MainActivity.class);
        openAppIntent.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        int immutableFlag = Build.VERSION.SDK_INT >= Build.VERSION_CODES.M
            ? PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT
            : PendingIntent.FLAG_UPDATE_CURRENT;

        PendingIntent openPending = PendingIntent.getActivity(this, 10, openAppIntent, immutableFlag);

        Intent stopIntent = new Intent(this, AgentVoiceService.class);
        stopIntent.setAction(ACTION_STOP_VOICE);
        PendingIntent stopPending = PendingIntent.getService(this, 11, stopIntent, immutableFlag);

        return new NotificationCompat.Builder(this, CHANNEL_ID)
            .setContentTitle("BINISTA AI · Agent Voice")
            .setContentText(statusText)
            .setSmallIcon(R.mipmap.ic_launcher)
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setPriority(NotificationCompat.PRIORITY_LOW)
            .setContentIntent(openPending)
            .addAction(0, "Stop Voice", stopPending)
            .build();
    }
}
