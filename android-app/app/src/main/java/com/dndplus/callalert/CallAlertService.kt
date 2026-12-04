package com.dndplus.callalert

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.ServiceInfo
import android.database.ContentObserver
import android.media.AudioAttributes
import android.media.AudioFocusRequest
import android.media.AudioManager
import android.media.MediaPlayer
import android.media.RingtoneManager
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.PowerManager
import android.os.SystemClock
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import android.provider.Settings
import android.provider.Telephony
import android.telephony.TelephonyManager
import androidx.core.app.NotificationCompat
import androidx.core.content.ContextCompat

class CallAlertService : Service() {

    private var mediaPlayer: MediaPlayer? = null
    private var wakeLock: PowerManager.WakeLock? = null
    private var dynamicCallReceiver: CallReceiver? = null
    private var dynamicSmsReceiver: SmsReceiver? = null
    private var alertHardwareReceiver: BroadcastReceiver? = null
    private var volumeContentObserver: ContentObserver? = null
    private var audioFocusRequest: AudioFocusRequest? = null
    private val mainHandler = Handler(Looper.getMainLooper())

    @Volatile
    private var isAlertActive = false

    @Volatile
    private var alertTriggerElapsedMs = 0L

    private var baselineAlarmVol = -1
    private var baselineRingVol = -1
    private var baselineMusicVol = -1

    private val autoStopAlertRunnable = Runnable {
        stopActiveAlertOnly()
    }

    private var retryLaunchRunnable: Runnable? = null

    companion object {
        private const val OLD_MONITOR_CHANNEL_ID = "dnd_plus_monitor_channel"
        private const val OLD_ALERT_CHANNEL_ID = "dnd_plus_alert_channel"
        private const val MONITOR_CHANNEL_ID = "dnd_plus_monitor_min_v2"
        private const val ALERT_CHANNEL_ID = "dnd_plus_alert_channel_v2"
        private const val SMS_CHANNEL_ID = "dnd_plus_sms_channel_v1"

        private const val MONITOR_NOTIFICATION_ID = 7070
        private const val ALERT_NOTIFICATION_ID = 7071
        private const val SMS_NOTIFICATION_BASE_ID = 7200

        private const val ACTION_MONITOR = "com.dndplus.callalert.ACTION_MONITOR"
        private const val ACTION_TRIGGER_CALL_ALERT = "com.dndplus.callalert.ACTION_TRIGGER_CALL_ALERT"
        private const val ACTION_TRIGGER_SMS_ALERT = "com.dndplus.callalert.ACTION_TRIGGER_SMS_ALERT"
        private const val ACTION_STOP_ALERT = "com.dndplus.callalert.ACTION_STOP_ALERT"

        private const val EXTRA_CALLER = "extra_caller"
        private const val EXTRA_CATEGORY = "extra_category"
        private const val EXTRA_PREVIEW = "extra_preview"
        private const val EXTRA_SMS_FULL_ALARM = "extra_sms_full_alarm"
        private const val ACTION_VOLUME_CHANGED = "android.media.VOLUME_CHANGED_ACTION"

        fun startMonitor(context: Context) {
            val intent = Intent(context, CallAlertService::class.java).apply {
                action = ACTION_MONITOR
            }
            try {
                ContextCompat.startForegroundService(context, intent)
            } catch (e: Exception) {
                CallLogStore.append(context, "startMonitor failed: ${e.javaClass.simpleName}")
            }
        }

        fun stopMonitor(context: Context) {
            context.stopService(Intent(context, CallAlertService::class.java))
        }

        fun triggerAlert(context: Context, callerDisplay: String) {
            triggerCallAlert(context, callerDisplay, "تست / قوانین انتخابی شما")
        }

        fun triggerCallAlert(context: Context, callerDisplay: String, categoryLabel: String) {
            val intent = Intent(context, CallAlertService::class.java).apply {
                action = ACTION_TRIGGER_CALL_ALERT
                putExtra(EXTRA_CALLER, callerDisplay)
                putExtra(EXTRA_CATEGORY, categoryLabel)
            }
            try {
                ContextCompat.startForegroundService(context, intent)
            } catch (e: Exception) {
                CallLogStore.append(context, "triggerCallAlert error: ${e.javaClass.simpleName}")
            }
        }

        fun triggerSmsAlert(
            context: Context,
            senderDisplay: String,
            categoryLabel: String,
            preview: String,
            fullAlarm: Boolean
        ) {
            val intent = Intent(context, CallAlertService::class.java).apply {
                action = ACTION_TRIGGER_SMS_ALERT
                putExtra(EXTRA_CALLER, senderDisplay)
                putExtra(EXTRA_CATEGORY, categoryLabel)
                putExtra(EXTRA_PREVIEW, preview)
                putExtra(EXTRA_SMS_FULL_ALARM, fullAlarm)
            }
            try {
                ContextCompat.startForegroundService(context, intent)
            } catch (e: Exception) {
                CallLogStore.append(context, "triggerSmsAlert error: ${e.javaClass.simpleName}")
            }
        }

        fun stopAlert(context: Context) {
            val intent = Intent(context, CallAlertService::class.java).apply {
                action = ACTION_STOP_ALERT
            }
            try {
                context.startService(intent)
            } catch (_: Exception) {
            }
        }
    }

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onCreate() {
        super.onCreate()
        createChannels()
        registerDynamicReceivers()
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        ensureForeground()

        when (intent?.action) {
            ACTION_TRIGGER_CALL_ALERT -> {
                val caller = intent.getStringExtra(EXTRA_CALLER) ?: "شماره ناشناس"
                val category = intent.getStringExtra(EXTRA_CATEGORY) ?: "قوانین تماس"
                startFullAlarmSession(
                    badge = "تماس ورودی در حالت خواب",
                    caller = caller,
                    category = category,
                    notifTitle = "هشدار تماس ($category)"
                )
            }

            ACTION_TRIGGER_SMS_ALERT -> {
                val sender = intent.getStringExtra(EXTRA_CALLER) ?: "فرستنده ناشناس"
                val category = intent.getStringExtra(EXTRA_CATEGORY) ?: "پیامک مجاز"
                val preview = intent.getStringExtra(EXTRA_PREVIEW) ?: "پیامک جدید دریافت شد"
                val fullAlarm = intent.getBooleanExtra(EXTRA_SMS_FULL_ALARM, false)

                postSmsNotification(sender, category, preview)
                if (fullAlarm) {
                    startFullAlarmSession(
                        badge = "پیامک مهم در حالت خواب",
                        caller = sender,
                        category = "$category · $preview",
                        notifTitle = "هشدار پیامک ($category)"
                    )
                } else {
                    playSmsChimeAndPulseWake()
                }
            }

            ACTION_STOP_ALERT -> {
                stopActiveAlertOnly()
            }
        }

        return START_STICKY
    }

    private fun startFullAlarmSession(
        badge: String,
        caller: String,
        category: String,
        notifTitle: String
    ) {
        val durationMs = AppPrefs.getAlarmDurationSec(this) * 1000L
        isAlertActive = true
        alertTriggerElapsedMs = SystemClock.elapsedRealtime()
        if (AppPrefs.isHardwareKeyDismissEnabled(this)) {
            registerAlertHardwareListeners()
        } else {
            unregisterAlertHardwareListeners()
        }
        showAlarmNotificationAndMaybeWake(
            badge = badge,
            caller = caller,
            category = category,
            notifTitle = notifTitle,
            wakeDurationMs = maxOf(20_000L, durationMs)
        )
        playAudio(looping = true, useCustomAlarmSound = true)
        if (AppPrefs.isAlertVibrateEnabled(this)) {
            startVibration(loop = true)
        }
        mainHandler.removeCallbacks(autoStopAlertRunnable)
        mainHandler.postDelayed(autoStopAlertRunnable, durationMs)
    }

    private fun playSmsChimeAndPulseWake() {
        if (isAlertActive) return
        if (AppPrefs.isWakeScreenEnabled(this)) {
            acquireScreenWakeLock(4500L)
        }
        playAudio(looping = false, useCustomAlarmSound = false)
        if (AppPrefs.isAlertVibrateEnabled(this)) {
            startVibration(loop = false)
        }
    }

    private fun postSmsNotification(sender: String, category: String, preview: String) {
        val openIntent = Intent(this, MainActivity::class.java)
        val openPending = PendingIntent.getActivity(
            this,
            201,
            openIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val smsNotification = NotificationCompat.Builder(this, SMS_CHANNEL_ID)
            .setSmallIcon(android.R.drawable.sym_action_chat)
            .setContentTitle(sender)
            .setContentText(preview)
            .setSubText(category)
            .setStyle(NotificationCompat.BigTextStyle().bigText(preview))
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setCategory(NotificationCompat.CATEGORY_MESSAGE)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setContentIntent(openPending)
            .setAutoCancel(true)
            .build()

        val nm = getSystemService(NotificationManager::class.java)
        val notifId = SMS_NOTIFICATION_BASE_ID + ((System.currentTimeMillis() / 1000L) % 50L).toInt()
        nm.notify(notifId, smsNotification)
    }

    private fun ensureForeground() {
        val notification = buildMonitorNotification()
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            startForeground(
                MONITOR_NOTIFICATION_ID,
                notification,
                ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK
            )
        } else {
            startForeground(MONITOR_NOTIFICATION_ID, notification)
        }
    }

    private fun registerDynamicReceivers() {
        if (dynamicCallReceiver == null) {
            val callReceiver = CallReceiver()
            val callFilter = IntentFilter(TelephonyManager.ACTION_PHONE_STATE_CHANGED).apply {
                priority = IntentFilter.SYSTEM_HIGH_PRIORITY
            }
            ContextCompat.registerReceiver(
                this,
                callReceiver,
                callFilter,
                ContextCompat.RECEIVER_EXPORTED
            )
            dynamicCallReceiver = callReceiver
        }

        if (dynamicSmsReceiver == null) {
            val smsReceiver = SmsReceiver()
            val smsFilter = IntentFilter(Telephony.Sms.Intents.SMS_RECEIVED_ACTION).apply {
                priority = IntentFilter.SYSTEM_HIGH_PRIORITY
            }
            ContextCompat.registerReceiver(
                this,
                smsReceiver,
                smsFilter,
                ContextCompat.RECEIVER_EXPORTED
            )
            dynamicSmsReceiver = smsReceiver
        }
    }

    private fun registerAlertHardwareListeners() {
        unregisterAlertHardwareListeners()
        snapshotStreamVolumes()

        val receiver = object : BroadcastReceiver() {
            override fun onReceive(context: Context, intent: Intent) {
                if (!isAlertActive) return
                val elapsed = SystemClock.elapsedRealtime() - alertTriggerElapsedMs
                when (intent.action) {
                    Intent.ACTION_SCREEN_OFF -> {
                        if (elapsed > 600L) {
                            CallLogStore.append(context, "STOP -> دکمه پاور (خاموش شدن صفحه)")
                            stopActiveAlertOnly()
                        }
                    }

                    Intent.ACTION_SCREEN_ON -> {
                        if (elapsed > 1500L) {
                            CallLogStore.append(context, "STOP -> دکمه پاور (روشن شدن صفحه)")
                            stopActiveAlertOnly()
                        }
                    }

                    ACTION_VOLUME_CHANGED -> {
                        if (elapsed > 500L) {
                            CallLogStore.append(context, "STOP -> دکمه ولوم")
                            stopActiveAlertOnly()
                        }
                    }
                }
            }
        }

        val filter = IntentFilter().apply {
            addAction(Intent.ACTION_SCREEN_OFF)
            addAction(Intent.ACTION_SCREEN_ON)
            addAction(ACTION_VOLUME_CHANGED)
        }
        ContextCompat.registerReceiver(
            this,
            receiver,
            filter,
            ContextCompat.RECEIVER_EXPORTED
        )
        alertHardwareReceiver = receiver

        val observer = object : ContentObserver(mainHandler) {
            override fun onChange(selfChange: Boolean) {
                if (!isAlertActive) return
                val elapsed = SystemClock.elapsedRealtime() - alertTriggerElapsedMs
                if (elapsed <= 500L) return
                if (hasAnyStreamVolumeChanged()) {
                    CallLogStore.append(this@CallAlertService, "STOP -> تغییر ولوم")
                    stopActiveAlertOnly()
                }
            }
        }
        try {
            contentResolver.registerContentObserver(
                Settings.System.CONTENT_URI,
                true,
                observer
            )
            volumeContentObserver = observer
        } catch (_: Exception) {
        }
    }

    private fun unregisterAlertHardwareListeners() {
        alertHardwareReceiver?.let {
            try {
                unregisterReceiver(it)
            } catch (_: Exception) {
            }
        }
        alertHardwareReceiver = null

        volumeContentObserver?.let {
            try {
                contentResolver.unregisterContentObserver(it)
            } catch (_: Exception) {
            }
        }
        volumeContentObserver = null
    }

    private fun snapshotStreamVolumes() {
        val am = getSystemService(Context.AUDIO_SERVICE) as AudioManager
        baselineAlarmVol = am.getStreamVolume(AudioManager.STREAM_ALARM)
        baselineRingVol = am.getStreamVolume(AudioManager.STREAM_RING)
        baselineMusicVol = am.getStreamVolume(AudioManager.STREAM_MUSIC)
    }

    private fun hasAnyStreamVolumeChanged(): Boolean {
        val am = getSystemService(Context.AUDIO_SERVICE) as AudioManager
        return am.getStreamVolume(AudioManager.STREAM_ALARM) != baselineAlarmVol ||
            am.getStreamVolume(AudioManager.STREAM_RING) != baselineRingVol ||
            am.getStreamVolume(AudioManager.STREAM_MUSIC) != baselineMusicVol
    }

    @Suppress("DEPRECATION")
    private fun acquireScreenWakeLock(durationMs: Long) {
        releaseWakeLock()
        val powerManager = getSystemService(Context.POWER_SERVICE) as PowerManager
        val flags = PowerManager.SCREEN_BRIGHT_WAKE_LOCK or
            PowerManager.ACQUIRE_CAUSES_WAKEUP or
            PowerManager.ON_AFTER_RELEASE

        wakeLock = powerManager.newWakeLock(flags, "DndPlus:CallWakeLock").apply {
            setReferenceCounted(false)
            acquire(durationMs)
        }
    }

    private fun showAlarmNotificationAndMaybeWake(
        badge: String,
        caller: String,
        category: String,
        notifTitle: String,
        wakeDurationMs: Long
    ) {
        val shouldWakeScreen = AppPrefs.isWakeScreenEnabled(this)

        val fullScreenIntent = Intent(this, IncomingAlertActivity::class.java).apply {
            putExtra(IncomingAlertActivity.EXTRA_CALLER_TEXT, caller)
            putExtra(IncomingAlertActivity.EXTRA_BADGE_TEXT, badge)
            putExtra(IncomingAlertActivity.EXTRA_CATEGORY_TEXT, category)
            addFlags(
                Intent.FLAG_ACTIVITY_NEW_TASK or
                    Intent.FLAG_ACTIVITY_SINGLE_TOP or
                    Intent.FLAG_ACTIVITY_CLEAR_TOP or
                    Intent.FLAG_ACTIVITY_NO_USER_ACTION
            )
        }
        val fullScreenPendingIntent = PendingIntent.getActivity(
            this,
            101,
            fullScreenIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val stopIntent = Intent(this, CallAlertService::class.java).apply {
            action = ACTION_STOP_ALERT
        }
        val stopPendingIntent = PendingIntent.getService(
            this,
            102,
            stopIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val builder = NotificationCompat.Builder(this, ALERT_CHANNEL_ID)
            .setSmallIcon(android.R.drawable.sym_call_incoming)
            .setContentTitle(notifTitle)
            .setContentText(caller.replace("\n", " · "))
            .setPriority(NotificationCompat.PRIORITY_MAX)
            .setCategory(NotificationCompat.CATEGORY_ALARM)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setContentIntent(fullScreenPendingIntent)
            .addAction(android.R.drawable.ic_media_pause, "قطع", stopPendingIntent)
            .setAutoCancel(true)

        if (shouldWakeScreen) {
            acquireScreenWakeLock(wakeDurationMs)
            builder.setFullScreenIntent(fullScreenPendingIntent, true)
        }

        val nm = getSystemService(NotificationManager::class.java)
        nm.notify(ALERT_NOTIFICATION_ID, builder.build())

        if (shouldWakeScreen) {
            try {
                startActivity(fullScreenIntent)
            } catch (e: Exception) {
                CallLogStore.append(this, "startActivity note: ${e.javaClass.simpleName}")
            }

            retryLaunchRunnable?.let { mainHandler.removeCallbacks(it) }
            val retry = Runnable {
                if (isAlertActive && !IncomingAlertActivity.isVisible) {
                    try {
                        startActivity(fullScreenIntent)
                    } catch (_: Exception) {
                    }
                }
            }
            retryLaunchRunnable = retry
            mainHandler.postDelayed(retry, 450L)
        }
    }

    private fun playAudio(looping: Boolean, useCustomAlarmSound: Boolean) {
        stopMediaPlayer()

        val audioManager = getSystemService(Context.AUDIO_SERVICE) as AudioManager
        val alarmAttributes = AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_ALARM)
            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
            .build()

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val req = AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK)
                .setAudioAttributes(alarmAttributes)
                .build()
            audioManager.requestAudioFocus(req)
            audioFocusRequest = req
        } else {
            @Suppress("DEPRECATION")
            audioManager.requestAudioFocus(
                null,
                AudioManager.STREAM_ALARM,
                AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK
            )
        }

        val customUriString = AppPrefs.prefs(this).getString(AppPrefs.KEY_SOUND_URI, null)
        val autoRingVol = AppPrefs.isAutoRingVolume(this)
        val sleepVolPercent = AppPrefs.getSleepVolumePercent(this)
        val playerVolume = if (autoRingVol) {
            (sleepVolPercent / 100f).coerceIn(0.05f, 1.0f)
        } else {
            1.0f
        }

        val player = MediaPlayer()
        try {
            player.setAudioAttributes(alarmAttributes)

            if (useCustomAlarmSound) {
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
            } else {
                val chimeUri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION)
                    ?: RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM)
                player.setDataSource(this, chimeUri)
            }

            player.isLooping = looping
            if (!looping) {
                player.setOnCompletionListener {
                    stopMediaPlayer()
                }
            }
            player.setVolume(playerVolume, playerVolume)
            player.prepare()
            player.start()
            mediaPlayer = player
        } catch (e: Exception) {
            CallLogStore.append(this, "MediaPlayer error: ${e.message}")
            player.release()
        }
    }

    @Suppress("DEPRECATION")
    private fun startVibration(loop: Boolean) {
        try {
            val vibrator: Vibrator? = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                val vm = getSystemService(Context.VIBRATOR_MANAGER_SERVICE) as? VibratorManager
                vm?.defaultVibrator
            } else {
                getSystemService(Context.VIBRATOR_SERVICE) as? Vibrator
            }
            if (vibrator == null || !vibrator.hasVibrator()) return

            val pattern = if (loop) {
                longArrayOf(0, 500, 400, 500)
            } else {
                longArrayOf(0, 180, 110, 180)
            }
            val repeatIndex = if (loop) 0 else -1
            val effect = VibrationEffect.createWaveform(pattern, repeatIndex)
            val attrs = AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_ALARM)
                .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                .build()
            vibrator.vibrate(effect, attrs)
        } catch (_: Exception) {
        }
    }

    @Suppress("DEPRECATION")
    private fun stopVibration() {
        try {
            val vibrator: Vibrator? = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                val vm = getSystemService(Context.VIBRATOR_MANAGER_SERVICE) as? VibratorManager
                vm?.defaultVibrator
            } else {
                getSystemService(Context.VIBRATOR_SERVICE) as? Vibrator
            }
            vibrator?.cancel()
        } catch (_: Exception) {
        }
    }

    private fun stopActiveAlertOnly() {
        isAlertActive = false
        mainHandler.removeCallbacks(autoStopAlertRunnable)
        retryLaunchRunnable?.let { mainHandler.removeCallbacks(it) }
        retryLaunchRunnable = null
        unregisterAlertHardwareListeners()
        stopMediaPlayer()
        stopVibration()
        releaseWakeLock()
        val nm = getSystemService(NotificationManager::class.java)
        nm.cancel(ALERT_NOTIFICATION_ID)
        sendBroadcast(Intent(IncomingAlertActivity.ACTION_CLOSE_ALERT_UI).setPackage(packageName))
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

        val audioManager = getSystemService(Context.AUDIO_SERVICE) as AudioManager
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            audioFocusRequest?.let { audioManager.abandonAudioFocusRequest(it) }
            audioFocusRequest = null
        }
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

    private fun createChannels() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val nm = getSystemService(NotificationManager::class.java)
            nm.deleteNotificationChannel(OLD_MONITOR_CHANNEL_ID)
            nm.deleteNotificationChannel(OLD_ALERT_CHANNEL_ID)

            val monitorChannel = NotificationChannel(
                MONITOR_CHANNEL_ID,
                "DND Plus",
                NotificationManager.IMPORTANCE_MIN
            ).apply {
                description = "پایش تماس و پیامک در پس‌زمینه"
                setShowBadge(false)
                enableLights(false)
                enableVibration(false)
                setSound(null, null)
            }
            nm.createNotificationChannel(monitorChannel)

            val alertChannel = NotificationChannel(
                ALERT_CHANNEL_ID,
                "هشدار خواب DND Plus",
                NotificationManager.IMPORTANCE_HIGH
            ).apply {
                description = "نمایش فوری روی صفحه قفل و روشن کردن صفحه"
                lockscreenVisibility = Notification.VISIBILITY_PUBLIC
                enableLights(true)
                enableVibration(false)
                setSound(null, null)
            }
            nm.createNotificationChannel(alertChannel)

            val smsChannel = NotificationChannel(
                SMS_CHANNEL_ID,
                "اعلان پیامک مجاز در خواب",
                NotificationManager.IMPORTANCE_HIGH
            ).apply {
                description = "نمایش اعلان پیامک گروه‌های مجاز در حالت DND"
                lockscreenVisibility = Notification.VISIBILITY_PUBLIC
                enableLights(true)
                enableVibration(false)
                setSound(null, null)
            }
            nm.createNotificationChannel(smsChannel)
        }
    }

    private fun buildMonitorNotification(): Notification {
        val openIntent = Intent(this, MainActivity::class.java)
        val openPending = PendingIntent.getActivity(
            this,
            100,
            openIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        return NotificationCompat.Builder(this, MONITOR_CHANNEL_ID)
            .setSmallIcon(android.R.drawable.sym_call_incoming)
            .setContentTitle("DND Plus")
            .setContentText("فعال")
            .setPriority(NotificationCompat.PRIORITY_MIN)
            .setShowWhen(false)
            .setOngoing(true)
            .setSilent(true)
            .setContentIntent(openPending)
            .build()
    }

    override fun onDestroy() {
        stopActiveAlertOnly()
        dynamicCallReceiver?.let {
            try {
                unregisterReceiver(it)
            } catch (_: Exception) {
            }
        }
        dynamicCallReceiver = null

        dynamicSmsReceiver?.let {
            try {
                unregisterReceiver(it)
            } catch (_: Exception) {
            }
        }
        dynamicSmsReceiver = null
        super.onDestroy()
    }
}
