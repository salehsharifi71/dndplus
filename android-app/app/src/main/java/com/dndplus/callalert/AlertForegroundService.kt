package com.dndplus.callalert

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.media.AudioAttributes
import android.media.MediaPlayer
import android.media.RingtoneManager
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.PowerManager
import androidx.core.app.NotificationCompat
import androidx.core.content.ContextCompat

class AlertForegroundService : Service() {

    private var mediaPlayer: MediaPlayer? = null
    private var wakeLock: PowerManager.WakeLock? = null
    private val mainHandler = Handler(Looper.getMainLooper())

    private val autoStopRunnable = Runnable {
        stopSelf()
    }

    companion object {
        private const val CHANNEL_ID = "dnd_plus_call_alert_channel"
        private const val NOTIFICATION_ID = 7071
        private const val EXTRA_CALLER = "extra_caller"
        private const val ACTION_STOP = "com.dndplus.callalert.ACTION_STOP_ALERT"
        private const val WAKE_DURATION_MS = 15_000L
        private const val MAX_ALARM_DURATION_MS = 45_000L

        fun start(context: Context, callerDisplay: String) {
            val intent = Intent(context, AlertForegroundService::class.java).apply {
                putExtra(EXTRA_CALLER, callerDisplay)
            }
            ContextCompat.startForegroundService(context, intent)
        }

        fun stop(context: Context) {
            context.stopService(Intent(context, AlertForegroundService::class.java))
        }
    }

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (intent?.action == ACTION_STOP) {
            stopSelf()
            return START_NOT_STICKY
        }

        val caller = intent?.getStringExtra(EXTRA_CALLER) ?: "شماره ناشناس"
        createNotificationChannel()
        val notification = buildNotification(caller)

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            startForeground(
                NOTIFICATION_ID,
                notification,
                ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK
            )
        } else {
            startForeground(NOTIFICATION_ID, notification)
        }

        wakeScreen()
        playAlarmSound()

        mainHandler.removeCallbacks(autoStopRunnable)
        mainHandler.postDelayed(autoStopRunnable, MAX_ALARM_DURATION_MS)

        return START_NOT_STICKY
    }

    @Suppress("DEPRECATION")
    private fun wakeScreen() {
        releaseWakeLock()
        val powerManager = getSystemService(Context.POWER_SERVICE) as PowerManager
        val flags = PowerManager.SCREEN_BRIGHT_WAKE_LOCK or
            PowerManager.ACQUIRE_CAUSES_WAKEUP or
            PowerManager.ON_AFTER_RELEASE

        wakeLock = powerManager.newWakeLock(flags, "DndPlus:CallWakeLock").apply {
            setReferenceCounted(false)
            acquire(WAKE_DURATION_MS)
        }
    }

    private fun playAlarmSound() {
        stopMediaPlayer()

        val prefs = getSharedPreferences(MainActivity.PREFS_NAME, Context.MODE_PRIVATE)
        val customUriString = prefs.getString(MainActivity.KEY_SOUND_URI, null)

        val alarmAttributes = AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_ALARM)
            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
            .build()

        val player = MediaPlayer()
        try {
            player.setAudioAttributes(alarmAttributes)

            val rawResId = resources.getIdentifier("fairyland", "raw", packageName)
            when {
                !customUriString.isNullOrBlank() -> {
                    player.setDataSource(this, Uri.parse(customUriString))
                }
                rawResId != 0 -> {
                    val rawUri = Uri.parse("android.resource://$packageName/$rawResId")
                    player.setDataSource(this, rawUri)
                }
                else -> {
                    val fallbackUri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM)
                        ?: RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE)
                    player.setDataSource(this, fallbackUri)
                }
            }

            player.isLooping = true
            player.prepare()
            player.start()
            mediaPlayer = player
        } catch (_: Exception) {
            player.release()
        }
    }

    private fun stopMediaPlayer() {
        mediaPlayer?.let { mp ->
            try {
                if (mp.isPlaying) mp.stop()
            } catch (_: Exception) {
            } finally {
                mp.release()
            }
        }
        mediaPlayer = null
    }

    private fun releaseWakeLock() {
        wakeLock?.let { wl ->
            try {
                if (wl.isHeld) wl.release()
            } catch (_: Exception) {
            }
        }
        wakeLock = null
    }

    private fun createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(
                CHANNEL_ID,
                "هشدار تماس ناشناس در DND",
                NotificationManager.IMPORTANCE_HIGH
            ).apply {
                description = "پخش صدا و روشن کردن صفحه برای تماس‌های غیرمخاطب و Private"
                setSound(null, null)
            }
            val manager = getSystemService(NotificationManager::class.java)
            manager.createNotificationChannel(channel)
        }
    }

    private fun buildNotification(caller: String): Notification {
        val stopIntent = Intent(this, AlertForegroundService::class.java).apply {
            action = ACTION_STOP
        }
        val stopPendingIntent = PendingIntent.getService(
            this,
            0,
            stopIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        return NotificationCompat.Builder(this, CHANNEL_ID)
            .setSmallIcon(android.R.drawable.sym_call_incoming)
            .setContentTitle("تماس ناشناس در حالت سکوت")
            .setContentText("تماس از: $caller")
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setCategory(NotificationCompat.CATEGORY_CALL)
            .setOngoing(true)
            .addAction(android.R.drawable.ic_media_pause, "قطع آلارم", stopPendingIntent)
            .build()
    }

    override fun onDestroy() {
        mainHandler.removeCallbacks(autoStopRunnable)
        stopMediaPlayer()
        releaseWakeLock()
        super.onDestroy()
    }
}
