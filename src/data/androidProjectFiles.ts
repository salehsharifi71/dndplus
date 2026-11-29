export type DndScope = 'not_allow_all' | 'priority_and_alarms';
export type SimFilter = 'sim1_only' | 'all_sims';

export interface ProjectConfig {
  packageName: string;
  dndScope: DndScope;
  simFilter: SimFilter;
  soundResourceName: string;
  wakeDurationSeconds: number;
}

export interface AndroidProjectFile {
  id: string;
  path: string;
  name: string;
  language: 'kotlin' | 'xml' | 'gradle' | 'properties' | 'markdown' | 'yaml';
  apiTag: string;
  summaryFa: string;
  content: string;
}

export const DEFAULT_PROJECT_CONFIG: ProjectConfig = {
  packageName: 'com.dndplus.callalert',
  dndScope: 'not_allow_all',
  simFilter: 'sim1_only',
  soundResourceName: 'fairyland',
  wakeDurationSeconds: 15,
};

export function generateAndroidProjectFiles(config: ProjectConfig): AndroidProjectFile[] {
  const pkgPath = config.packageName.replace(/\./g, '/');
  const sanitizedSound = config.soundResourceName.toLowerCase().replace(/[^a-z0-9_]/g, '') || 'fairyland';

  const dndConditionCode =
    config.dndScope === 'not_allow_all'
      ? `// معادل دقیق تنظیمات MacroDroid: Not in mode: Allow All + پشتیبانی از MIUI zen_mode
        val isStandardDnd = filter != NotificationManager.INTERRUPTION_FILTER_ALL
        val isMiuiZen = try {
            android.provider.Settings.Global.getInt(context.contentResolver, "zen_mode", 0) != 0
        } catch (_: Exception) {
            false
        }
        return isStandardDnd || isMiuiZen`
      : `// فقط در حالت Priority یا Alarms (در حالت سکوت کامل Total Silence زنگ نزند)
        return filter == NotificationManager.INTERRUPTION_FILTER_PRIORITY ||
            filter == NotificationManager.INTERRUPTION_FILTER_ALARMS`;

  const simFilterDefault = config.simFilter === 'sim1_only' ? 'true' : 'false';

  const settingsGradle = `pluginManagement {
    repositories {
        google()
        mavenCentral()
        gradlePluginPortal()
    }
}

dependencyResolutionManagement {
    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
    repositories {
        google()
        mavenCentral()
    }
}

rootProject.name = "DndPlusCallAlert"
include(":app")
`;

  const rootBuildGradle = `plugins {
    id("com.android.application") version "8.5.2" apply false
    id("org.jetbrains.kotlin.android") version "1.9.24" apply false
}
`;

  const gradleProperties = `org.gradle.jvmargs=-Xmx2048m -Dfile.encoding=UTF-8
android.useAndroidX=true
kotlin.code.style=official
android.nonTransitiveRClass=true
`;

  const appBuildGradle = `plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "${config.packageName}"
    compileSdk = 34

    defaultConfig {
        applicationId = "${config.packageName}"
        minSdk = 26
        targetSdk = 34
        versionCode = 1
        versionName = "1.0.0"
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.13.1")
    implementation("androidx.appcompat:appcompat:1.7.0")
    implementation("com.google.android.material:material:1.12.0")
}
`;

  const manifestXml = `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android">

    <!-- دسترسی‌های ضروری برای تشخیص وضعیت تماس، شماره تماس‌گیرنده و مخاطبین -->
    <uses-permission android:name="android.permission.READ_PHONE_STATE" />
    <uses-permission android:name="android.permission.READ_CALL_LOG" />
    <uses-permission android:name="android.permission.READ_CONTACTS" />

    <!-- روشن کردن صفحه و اجرای سرویس پس‌زمینه برای پخش آلارم در حالت DND -->
    <uses-permission android:name="android.permission.WAKE_LOCK" />
    <uses-permission android:name="android.permission.FOREGROUND_SERVICE" />
    <uses-permission android:name="android.permission.FOREGROUND_SERVICE_MEDIA_PLAYBACK" />
    <uses-permission android:name="android.permission.POST_NOTIFICATIONS" />
    <uses-permission android:name="android.permission.ACCESS_NOTIFICATION_POLICY" />
    <uses-permission android:name="android.permission.USE_FULL_SCREEN_INTENT" />
    <uses-permission android:name="android.permission.RECEIVE_BOOT_COMPLETED" />
    <uses-permission android:name="android.permission.SYSTEM_ALERT_WINDOW" />

    <application
        android:allowBackup="true"
        android:icon="@android:drawable/sym_call_incoming"
        android:label="@string/app_name"
        android:supportsRtl="true"
        android:theme="@style/Theme.Material3.DayNight.NoActionBar">

        <activity
            android:name=".MainActivity"
            android:exported="true">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
        </activity>

        <!-- صفحه بیدارکننده روی صفحه قفل شیائومی و اندروید ۱۰ تا ۱۴ -->
        <activity
            android:name=".IncomingAlertActivity"
            android:excludeFromRecents="true"
            android:exported="false"
            android:launchMode="singleTop"
            android:showWhenLocked="true"
            android:turnScreenOn="true" />

        <!-- دریافت رویداد PHONE_STATE برای پوشش کامل تماس‌های Private و ناشناس -->
        <receiver
            android:name=".CallReceiver"
            android:enabled="true"
            android:exported="true">
            <intent-filter android:priority="999">
                <action android:name="android.intent.action.PHONE_STATE" />
            </intent-filter>
        </receiver>

        <receiver
            android:name=".BootReceiver"
            android:enabled="true"
            android:exported="true">
            <intent-filter>
                <action android:name="android.intent.action.BOOT_COMPLETED" />
                <action android:name="android.intent.action.MY_PACKAGE_REPLACED" />
            </intent-filter>
        </receiver>

        <!-- سرویس Foreground پایدار برای دور زدن محدودیت اندروید ۱۲+ و پخش صدا با USAGE_ALARM -->
        <service
            android:name=".CallAlertService"
            android:enabled="true"
            android:exported="false"
            android:foregroundServiceType="mediaPlayback" />

    </application>
</manifest>
`;

  const callStateTrackerKt = `package ${config.packageName}

/**
 * مدیریت وضعیت تماس و جلوگیری از اجرای تکراری روی رویدادهای پشت‌سرهم PHONE_STATE.
 * در اندروید ۹ به بالا، سیستم برای هر تماس ورودی معمولاً دو Broadcast ارسال می‌کند:
 * ۱) پیام بدون EXTRA_INCOMING_NUMBER (برای برنامه‌های فاقد دسترسی Call Log)
 * ۲) پیام همراه با کلید EXTRA_INCOMING_NUMBER (که برای شماره‌های Private مقدار آن null یا خالی است)
 */
object CallStateTracker {

    @Volatile
    private var isRingingSessionActive = false

    @Volatile
    private var lastTriggerTimestampMs = 0L

    private const val DUPLICATE_WINDOW_MS = 4000L

    @Synchronized
    fun tryStartRingingSession(): Boolean {
        val now = System.currentTimeMillis()
        if (isRingingSessionActive && (now - lastTriggerTimestampMs) < DUPLICATE_WINDOW_MS) {
            return false
        }
        isRingingSessionActive = true
        lastTriggerTimestampMs = now
        return true
    }

    @Synchronized
    fun resetSession() {
        isRingingSessionActive = false
        lastTriggerTimestampMs = 0L
    }
}
`;

  const dndUtilsKt = `package ${config.packageName}

import android.app.NotificationManager
import android.content.Context

object DndUtils {

    /**
     * بررسی فعال بودن حالت Do Not Disturb با استفاده از NotificationManager
     */
    fun isDndEnabled(context: Context): Boolean {
        val notificationManager =
            context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        val filter = notificationManager.currentInterruptionFilter
        ${dndConditionCode}
    }

    fun getDndLabel(context: Context): String {
        val notificationManager =
            context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        return when (notificationManager.currentInterruptionFilter) {
            NotificationManager.INTERRUPTION_FILTER_ALL -> "Allow All (عادی)"
            NotificationManager.INTERRUPTION_FILTER_PRIORITY -> "Priority Only (DND فعال)"
            NotificationManager.INTERRUPTION_FILTER_ALARMS -> "Alarms Only (DND فعال)"
            NotificationManager.INTERRUPTION_FILTER_NONE -> "Total Silence (سکوت کامل)"
            else -> "Unknown"
        }
    }
}
`;

  const contactUtilsKt = `package ${config.packageName}

import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import android.net.Uri
import android.provider.ContactsContract
import androidx.core.content.ContextCompat

object ContactUtils {

    /**
     * تشخیص شماره Private / Hidden / Restricted
     * زمانی که کلید EXTRA_INCOMING_NUMBER در Intent وجود داشته باشد اما مقدار آن خالی یا null باشد
     * یا متن‌های سیستمی مانند "Private" / "Unknown" داشته باشد، تماس Private محسوب می‌شود.
     */
    fun isPrivateOrUnknownNumber(rawNumber: String?): Boolean {
        if (rawNumber.isNullOrBlank()) return true
        val normalized = rawNumber.trim().lowercase()
        return normalized == "unknown" ||
            normalized == "private" ||
            normalized == "private number" ||
            normalized == "restricted" ||
            normalized == "-1" ||
            normalized == "-2"
    }

    /**
     * جستجو در دفترچه تلفن گوشی با ContactsContract.PhoneLookup
     * این API به صورت خودکار پیش‌شماره‌های +98 و 09 را تطبیق می‌دهد.
     */
    fun isSavedContact(context: Context, phoneNumber: String?): Boolean {
        if (isPrivateOrUnknownNumber(phoneNumber)) return false

        val hasPermission = ContextCompat.checkSelfPermission(
            context,
            Manifest.permission.READ_CONTACTS
        ) == PackageManager.PERMISSION_GRANTED
        if (!hasPermission) return false

        val lookupUri: Uri = Uri.withAppendedPath(
            ContactsContract.PhoneLookup.CONTENT_FILTER_URI,
            Uri.encode(phoneNumber)
        )

        val projection = arrayOf(ContactsContract.PhoneLookup._ID)
        return try {
            context.contentResolver.query(lookupUri, projection, null, null, null)?.use { cursor ->
                cursor.moveToFirst()
            } ?: false
        } catch (_: SecurityException) {
            false
        } catch (_: Exception) {
            false
        }
    }
}
`;

  const callReceiverKt = `package ${config.packageName}

import android.Manifest
import android.annotation.SuppressLint
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.telephony.SubscriptionManager
import android.telephony.TelephonyManager
import androidx.core.content.ContextCompat
import java.util.concurrent.Executors

class CallReceiver : BroadcastReceiver() {

    companion object {
        private val executor = Executors.newSingleThreadExecutor()
    }

    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action != TelephonyManager.ACTION_PHONE_STATE_CHANGED) return

        val prefs = context.getSharedPreferences(MainActivity.PREFS_NAME, Context.MODE_PRIVATE)
        val isServiceEnabled = prefs.getBoolean(MainActivity.KEY_ENABLED, true)
        if (!isServiceEnabled) return

        val state = intent.getStringExtra(TelephonyManager.EXTRA_STATE) ?: return

        when (state) {
            TelephonyManager.EXTRA_STATE_RINGING -> {
                val hasNumberExtra = intent.hasExtra(TelephonyManager.EXTRA_INCOMING_NUMBER)
                if (!hasNumberExtra) {
                    CallLogStore.append(context, "RINGING [بدون شماره] رد شد (منتظر Broadcast دوم)")
                    return
                }

                val sim1Only = prefs.getBoolean(MainActivity.KEY_SIM1_ONLY, ${simFilterDefault})
                if (sim1Only && !isMatchingSimSlot(context, intent, targetSlotIndex = 0)) {
                    CallLogStore.append(context, "RINGING روی سیم‌کارت ۲ رد شد (فیلتر SIM 1)")
                    return
                }

                if (!CallStateTracker.tryStartRingingSession()) {
                    return
                }

                val incomingNumber = intent.getStringExtra(TelephonyManager.EXTRA_INCOMING_NUMBER)
                val pendingResult = goAsync()

                executor.execute {
                    try {
                        handleIncomingCall(context.applicationContext, incomingNumber)
                    } finally {
                        pendingResult.finish()
                    }
                }
            }

            TelephonyManager.EXTRA_STATE_OFFHOOK,
            TelephonyManager.EXTRA_STATE_IDLE -> {
                CallStateTracker.resetSession()
                CallAlertService.stopAlert(context.applicationContext)
            }
        }
    }

    private fun handleIncomingCall(context: Context, incomingNumber: String?) {
        val isDndEnabled = DndUtils.isDndEnabled(context)
        if (!isDndEnabled) {
            CallLogStore.append(context, "RINGING (\${incomingNumber ?: "Private"}) -> DND غیرفعال بود")
            return
        }

        val isPrivateNumber = ContactUtils.isPrivateOrUnknownNumber(incomingNumber)
        val isSavedContact = if (isPrivateNumber) {
            false
        } else {
            ContactUtils.isSavedContact(context, incomingNumber)
        }

        if (isPrivateNumber || !isSavedContact) {
            val label = if (isPrivateNumber) "Private/Unknown" else incomingNumber.orEmpty()
            CallLogStore.append(context, "TRIGGER -> $label (DND=true, Saved=false)")
            CallAlertService.triggerAlert(context, incomingNumber ?: "شماره Private")
        } else {
            CallLogStore.append(context, "SILENT -> $incomingNumber (در مخاطبین ذخیره شده)")
        }
    }

    @SuppressLint("MissingPermission")
    @Suppress("SameParameterValue", "DEPRECATION")
    private fun isMatchingSimSlot(
        context: Context,
        intent: Intent,
        targetSlotIndex: Int
    ): Boolean {
        val extras = intent.extras ?: return true

        val directSlot = when {
            extras.containsKey("slot") -> extras.getInt("slot", -1)
            extras.containsKey("simId") -> extras.getInt("simId", -1)
            extras.containsKey("android.telephony.extra.SLOT_INDEX") ->
                extras.getInt("android.telephony.extra.SLOT_INDEX", -1)
            else -> -1
        }
        if (directSlot >= 0) {
            return directSlot == targetSlotIndex
        }

        val subId = when {
            extras.containsKey("subscription") -> extras.getInt("subscription", -1)
            extras.containsKey("android.telephony.extra.SUBSCRIPTION_INDEX") ->
                extras.getInt("android.telephony.extra.SUBSCRIPTION_INDEX", -1)
            else -> -1
        }
        if (subId >= 0 && Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP_MR1) {
            val hasPhonePerm = ContextCompat.checkSelfPermission(
                context,
                Manifest.permission.READ_PHONE_STATE
            ) == PackageManager.PERMISSION_GRANTED
            if (hasPhonePerm) {
                val subManager =
                    context.getSystemService(Context.TELEPHONY_SUBSCRIPTION_SERVICE) as SubscriptionManager
                val info = subManager.getActiveSubscriptionInfo(subId)
                if (info != null) {
                    return info.simSlotIndex == targetSlotIndex
                }
            }
        }
        return true
    }
}
`;

  const callAlertServiceKt = `package ${config.packageName}

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.ServiceInfo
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
import android.telephony.TelephonyManager
import androidx.core.app.NotificationCompat
import androidx.core.content.ContextCompat

class CallAlertService : Service() {

    private var mediaPlayer: MediaPlayer? = null
    private var wakeLock: PowerManager.WakeLock? = null
    private var dynamicReceiver: CallReceiver? = null
    private var audioFocusRequest: AudioFocusRequest? = null
    private val mainHandler = Handler(Looper.getMainLooper())

    private val autoStopAlertRunnable = Runnable {
        stopActiveAlertOnly()
    }

    companion object {
        private const val MONITOR_CHANNEL_ID = "dnd_plus_monitor_channel"
        private const val ALERT_CHANNEL_ID = "dnd_plus_alert_channel"
        private const val MONITOR_NOTIFICATION_ID = 7070
        private const val ALERT_NOTIFICATION_ID = 7071

        private const val ACTION_MONITOR = "${config.packageName}.ACTION_MONITOR"
        private const val ACTION_TRIGGER_ALERT = "${config.packageName}.ACTION_TRIGGER_ALERT"
        private const val ACTION_STOP_ALERT = "${config.packageName}.ACTION_STOP_ALERT"
        private const val EXTRA_CALLER = "extra_caller"

        private const val WAKE_DURATION_MS = ${config.wakeDurationSeconds * 1000}L
        private const val MAX_ALARM_DURATION_MS = 45_000L

        fun startMonitor(context: Context) {
            val intent = Intent(context, CallAlertService::class.java).apply {
                action = ACTION_MONITOR
            }
            try {
                ContextCompat.startForegroundService(context, intent)
            } catch (e: Exception) {
                CallLogStore.append(context, "startMonitor failed: \${e.javaClass.simpleName}")
            }
        }

        fun stopMonitor(context: Context) {
            context.stopService(Intent(context, CallAlertService::class.java))
        }

        fun triggerAlert(context: Context, callerDisplay: String) {
            val intent = Intent(context, CallAlertService::class.java).apply {
                action = ACTION_TRIGGER_ALERT
                putExtra(EXTRA_CALLER, callerDisplay)
            }
            try {
                ContextCompat.startForegroundService(context, intent)
            } catch (e: Exception) {
                CallLogStore.append(context, "triggerAlert FGS error: \${e.javaClass.simpleName}")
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
        registerDynamicCallReceiver()
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        ensureForeground()

        when (intent?.action) {
            ACTION_TRIGGER_ALERT -> {
                val caller = intent.getStringExtra(EXTRA_CALLER) ?: "شماره ناشناس"
                wakeScreenAndShowUi(caller)
                playAlarmSound()
                mainHandler.removeCallbacks(autoStopAlertRunnable)
                mainHandler.postDelayed(autoStopAlertRunnable, MAX_ALARM_DURATION_MS)
            }

            ACTION_STOP_ALERT -> {
                stopActiveAlertOnly()
            }
        }

        return START_STICKY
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

    private fun registerDynamicCallReceiver() {
        if (dynamicReceiver != null) return
        val receiver = CallReceiver()
        val filter = IntentFilter(TelephonyManager.ACTION_PHONE_STATE_CHANGED).apply {
            priority = IntentFilter.SYSTEM_HIGH_PRIORITY
        }
        ContextCompat.registerReceiver(
            this,
            receiver,
            filter,
            ContextCompat.RECEIVER_EXPORTED
        )
        dynamicReceiver = receiver
    }

    @Suppress("DEPRECATION")
    private fun wakeScreenAndShowUi(caller: String) {
        releaseWakeLock()
        val powerManager = getSystemService(Context.POWER_SERVICE) as PowerManager
        val flags = PowerManager.FULL_WAKE_LOCK or
            PowerManager.ACQUIRE_CAUSES_WAKEUP or
            PowerManager.ON_AFTER_RELEASE

        wakeLock = powerManager.newWakeLock(flags, "DndPlus:CallWakeLock").apply {
            setReferenceCounted(false)
            acquire(WAKE_DURATION_MS)
        }

        val fullScreenIntent = Intent(this, IncomingAlertActivity::class.java).apply {
            putExtra(IncomingAlertActivity.EXTRA_CALLER_TEXT, caller)
            addFlags(
                Intent.FLAG_ACTIVITY_NEW_TASK or
                    Intent.FLAG_ACTIVITY_SINGLE_TOP or
                    Intent.FLAG_ACTIVITY_CLEAR_TOP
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

        val alertNotification = NotificationCompat.Builder(this, ALERT_CHANNEL_ID)
            .setSmallIcon(android.R.drawable.sym_call_incoming)
            .setContentTitle("تماس ناشناس در حالت سکوت")
            .setContentText("تماس از: $caller")
            .setPriority(NotificationCompat.PRIORITY_MAX)
            .setCategory(NotificationCompat.CATEGORY_CALL)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setFullScreenIntent(fullScreenPendingIntent, true)
            .addAction(android.R.drawable.ic_media_pause, "قطع آلارم", stopPendingIntent)
            .setAutoCancel(true)
            .build()

        val nm = getSystemService(NotificationManager::class.java)
        nm.notify(ALERT_NOTIFICATION_ID, alertNotification)

        try {
            startActivity(fullScreenIntent)
        } catch (e: Exception) {
            CallLogStore.append(this, "startActivity note: \${e.javaClass.simpleName}")
        }
    }

    private fun playAlarmSound() {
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

        val prefs = getSharedPreferences(MainActivity.PREFS_NAME, Context.MODE_PRIVATE)
        val customUriString = prefs.getString(MainActivity.KEY_SOUND_URI, null)

        val player = MediaPlayer()
        try {
            player.setAudioAttributes(alarmAttributes)

            val rawResId = resources.getIdentifier("${sanitizedSound}", "raw", packageName)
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
            player.setVolume(1.0f, 1.0f)
            player.prepare()
            player.start()
            mediaPlayer = player
        } catch (e: Exception) {
            CallLogStore.append(this, "MediaPlayer error: \${e.message}")
            player.release()
        }
    }

    private fun stopActiveAlertOnly() {
        mainHandler.removeCallbacks(autoStopAlertRunnable)
        stopMediaPlayer()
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

            val monitorChannel = NotificationChannel(
                MONITOR_CHANNEL_ID,
                "سرویس پایش تماس DND Plus",
                NotificationManager.IMPORTANCE_LOW
            ).apply {
                description = "پایش فعال تماس‌های ناشناس در حالت سکوت"
                setShowBadge(false)
            }
            nm.createNotificationChannel(monitorChannel)

            val alertChannel = NotificationChannel(
                ALERT_CHANNEL_ID,
                "هشدار فوری تماس ناشناس",
                NotificationManager.IMPORTANCE_HIGH
            ).apply {
                description = "روشن کردن صفحه هنگام تماس ناشناس در DND"
                lockscreenVisibility = Notification.VISIBILITY_PUBLIC
                setSound(null, null)
            }
            nm.createNotificationChannel(alertChannel)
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
            .setContentTitle("DND Plus فعال است")
            .setContentText("در انتظار تماس ناشناس یا Private در حالت DND")
            .setOngoing(true)
            .setSilent(true)
            .setContentIntent(openPending)
            .build()
    }

    override fun onDestroy() {
        stopActiveAlertOnly()
        dynamicReceiver?.let {
            try {
                unregisterReceiver(it)
            } catch (_: Exception) {
            }
        }
        dynamicReceiver = null
        super.onDestroy()
    }
}
`;

  const incomingAlertActivityKt = `package ${config.packageName}

import android.app.KeyguardManager
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.os.Build
import android.os.Bundle
import android.view.WindowManager
import android.widget.Button
import android.widget.TextView
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat

class IncomingAlertActivity : AppCompatActivity() {

    companion object {
        const val EXTRA_CALLER_TEXT = "extra_caller_text"
        const val ACTION_CLOSE_ALERT_UI = "${config.packageName}.CLOSE_ALERT_UI"
    }

    private val closeReceiver = object : BroadcastReceiver() {
        override fun onReceive(context: Context, intent: Intent) {
            finish()
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
            setShowWhenLocked(true)
            setTurnScreenOn(true)
            val km = getSystemService(Context.KEYGUARD_SERVICE) as KeyguardManager
            km.requestDismissKeyguard(this, null)
        } else {
            @Suppress("DEPRECATION")
            window.addFlags(
                WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED or
                    WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON or
                    WindowManager.LayoutParams.FLAG_DISMISS_KEYGUARD
            )
        }
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)

        setContentView(R.layout.activity_incoming_alert)

        val caller = intent.getStringExtra(EXTRA_CALLER_TEXT) ?: "شماره ناشناس"
        findViewById<TextView>(R.id.tvAlertCaller).text = caller

        findViewById<Button>(R.id.btnDismissAlert).setOnClickListener {
            CallAlertService.stopAlert(this)
            finish()
        }

        val filter = IntentFilter(ACTION_CLOSE_ALERT_UI)
        ContextCompat.registerReceiver(
            this,
            closeReceiver,
            filter,
            ContextCompat.RECEIVER_NOT_EXPORTED
        )
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        val caller = intent.getStringExtra(EXTRA_CALLER_TEXT) ?: "شماره ناشناس"
        findViewById<TextView>(R.id.tvAlertCaller).text = caller
    }

    override fun onDestroy() {
        try {
            unregisterReceiver(closeReceiver)
        } catch (_: Exception) {
        }
        super.onDestroy()
    }
}
`;

  const bootReceiverKt = `package ${config.packageName}

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

class BootReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val prefs = context.getSharedPreferences(MainActivity.PREFS_NAME, Context.MODE_PRIVATE)
        if (prefs.getBoolean(MainActivity.KEY_ENABLED, true)) {
            CallAlertService.startMonitor(context.applicationContext)
        }
    }
}
`;

  const callLogStoreKt = `package ${config.packageName}

import android.content.Context
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

object CallLogStore {
    private const val PREFS_LOG = "dnd_plus_logs"
    private const val KEY_LINES = "event_lines"
    private const val MAX_LINES = 15

    fun append(context: Context, message: String) {
        val time = SimpleDateFormat("HH:mm:ss", Locale.US).format(Date())
        val entry = "[$time] $message"
        val prefs = context.getSharedPreferences(PREFS_LOG, Context.MODE_PRIVATE)
        val existing = prefs.getString(KEY_LINES, "") ?: ""
        val lines = existing.split("\\n").filter { it.isNotBlank() }.toMutableList()
        lines.add(0, entry)
        val trimmed = lines.take(MAX_LINES).joinToString("\\n")
        prefs.edit().putString(KEY_LINES, trimmed).apply()
    }

    fun readAll(context: Context): String {
        val prefs = context.getSharedPreferences(PREFS_LOG, Context.MODE_PRIVATE)
        val text = prefs.getString(KEY_LINES, "") ?: ""
        return text.ifBlank { "هنوز رویداد تماسی ثبت نشده است." }
    }
}
`;

  const mainActivityKt = `package ${config.packageName}

import android.Manifest
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import android.widget.Button
import android.widget.TextView
import android.widget.Toast
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import com.google.android.material.switchmaterial.SwitchMaterial

class MainActivity : AppCompatActivity() {

    companion object {
        const val PREFS_NAME = "dnd_plus_prefs"
        const val KEY_ENABLED = "service_enabled"
        const val KEY_SIM1_ONLY = "sim1_only"
        const val KEY_SOUND_URI = "custom_sound_uri"
    }

    private lateinit var tvStatus: TextView
    private lateinit var tvPermissions: TextView
    private lateinit var tvSoundPath: TextView
    private lateinit var tvEventLog: TextView
    private lateinit var switchEnable: SwitchMaterial
    private lateinit var switchSim1Only: SwitchMaterial

    private val permissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestMultiplePermissions()
    ) {
        updateStatusUi()
        if (switchEnable.isChecked) {
            CallAlertService.startMonitor(this)
        }
    }

    private val pickAudioLauncher = registerForActivityResult(
        ActivityResultContracts.OpenDocument()
    ) { uri: Uri? ->
        if (uri != null) {
            try {
                contentResolver.takePersistableUriPermission(
                    uri,
                    Intent.FLAG_GRANT_READ_URI_PERMISSION
                )
            } catch (_: SecurityException) {
            }
            getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
                .edit()
                .putString(KEY_SOUND_URI, uri.toString())
                .apply()
            Toast.makeText(this, "صدای آلارم دلخواه ذخیره شد", Toast.LENGTH_SHORT).show()
            updateStatusUi()
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main)

        tvStatus = findViewById(R.id.tvStatus)
        tvPermissions = findViewById(R.id.tvPermissions)
        tvSoundPath = findViewById(R.id.tvSoundPath)
        tvEventLog = findViewById(R.id.tvEventLog)
        switchEnable = findViewById(R.id.switchEnable)
        switchSim1Only = findViewById(R.id.switchSim1Only)

        val prefs = getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val isEnabled = prefs.getBoolean(KEY_ENABLED, true)
        switchEnable.isChecked = isEnabled
        switchSim1Only.isChecked = prefs.getBoolean(KEY_SIM1_ONLY, ${simFilterDefault})

        if (isEnabled) {
            CallAlertService.startMonitor(this)
        }

        switchEnable.setOnCheckedChangeListener { _, isChecked ->
            prefs.edit().putBoolean(KEY_ENABLED, isChecked).apply()
            if (isChecked) {
                CallAlertService.startMonitor(this)
            } else {
                CallAlertService.stopMonitor(this)
            }
            updateStatusUi()
        }

        switchSim1Only.setOnCheckedChangeListener { _, isChecked ->
            prefs.edit().putBoolean(KEY_SIM1_ONLY, isChecked).apply()
        }

        findViewById<Button>(R.id.btnGrantPermissions).setOnClickListener {
            requestRequiredPermissions()
        }

        findViewById<Button>(R.id.btnOverlayPermission).setOnClickListener {
            val intent = Intent(
                Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
                Uri.parse("package:$packageName")
            )
            startActivity(intent)
        }

        findViewById<Button>(R.id.btnPickSound).setOnClickListener {
            pickAudioLauncher.launch(arrayOf("audio/*"))
        }

        findViewById<Button>(R.id.btnTestAlert).setOnClickListener {
            CallAlertService.triggerAlert(this, "تست آلارم (ناشناس)")
        }

        findViewById<Button>(R.id.btnStopAlert).setOnClickListener {
            CallAlertService.stopAlert(this)
        }

        findViewById<Button>(R.id.btnMiuiBattery).setOnClickListener {
            val intent = Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS).apply {
                data = Uri.fromParts("package", packageName, null)
            }
            startActivity(intent)
        }

        updateStatusUi()
    }

    override fun onResume() {
        super.onResume()
        updateStatusUi()
    }

    private fun requiredPermissions(): List<String> {
        val perms = mutableListOf(
            Manifest.permission.READ_PHONE_STATE,
            Manifest.permission.READ_CALL_LOG,
            Manifest.permission.READ_CONTACTS
        )
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            perms.add(Manifest.permission.POST_NOTIFICATIONS)
        }
        return perms
    }

    private fun requestRequiredPermissions() {
        val missing = requiredPermissions().filter {
            ContextCompat.checkSelfPermission(this, it) != PackageManager.PERMISSION_GRANTED
        }
        if (missing.isEmpty()) {
            Toast.makeText(this, "همه دسترسی‌ها فعال هستند", Toast.LENGTH_SHORT).show()
        } else {
            permissionLauncher.launch(missing.toTypedArray())
        }
    }

    private fun updateStatusUi() {
        val prefs = getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val enabled = prefs.getBoolean(KEY_ENABLED, true)
        val dndState = DndUtils.getDndLabel(this)
        val canOverlay = Settings.canDrawOverlays(this)

        tvStatus.text = if (enabled) {
            "سرویس پایش فعال است • DND: $dndState"
        } else {
            "سرویس متوقف است • DND: $dndState"
        }

        val missing = requiredPermissions().filter {
            ContextCompat.checkSelfPermission(this, it) != PackageManager.PERMISSION_GRANTED
        }
        val permText = if (missing.isEmpty()) {
            "دسترسی‌های Phone، Call Log و Contacts کامل است."
        } else {
            "دسترسی‌های ناقص: \${missing.joinToString { it.substringAfterLast('.') }}"
        }
        val overlayText = if (canOverlay) {
            "نمایش روی برنامه‌های دیگر: فعال"
        } else {
            "نمایش روی برنامه‌های دیگر: غیرفعال (دکمه ۲ را بزنید)"
        }
        tvPermissions.text = "$permText\\n$overlayText"

        val soundUri = prefs.getString(KEY_SOUND_URI, null)
        tvSoundPath.text = if (soundUri.isNullOrBlank()) {
            "صدای فعلی: res/raw/${sanitizedSound} یا زنگ آلارم پیش‌فرض"
        } else {
            "صدای سفارشی انتخاب شده: $soundUri"
        }

        tvEventLog.text = CallLogStore.readAll(this)
    }
}
`;

  const activityMainXml = `<?xml version="1.0" encoding="utf-8"?>
<ScrollView xmlns:android="http://schemas.android.com/apk/res/android"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:background="#F8FAFC"
    android:padding="20dp">

    <LinearLayout
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:orientation="vertical">

        <TextView
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:text="@string/app_name"
            android:textColor="#0F172A"
            android:textSize="22sp"
            android:textStyle="bold" />

        <TextView
            android:id="@+id/tvStatus"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_marginTop="8dp"
            android:textColor="#334155"
            android:textSize="14sp" />

        <com.google.android.material.switchmaterial.SwitchMaterial
            android:id="@+id/switchEnable"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_marginTop="14dp"
            android:text="فعال بودن سرویس پایش تماس در پس‌زمینه"
            android:textSize="15sp" />

        <com.google.android.material.switchmaterial.SwitchMaterial
            android:id="@+id/switchSim1Only"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_marginTop="6dp"
            android:text="فقط سیم‌کارت ۱ (در صورت خاموش بودن: هر دو سیم‌کارت)"
            android:textSize="14sp" />

        <TextView
            android:id="@+id/tvPermissions"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_marginTop="14dp"
            android:textColor="#475569"
            android:textSize="13sp" />

        <Button
            android:id="@+id/btnGrantPermissions"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_marginTop="8dp"
            android:text="۱. اعطای دسترسی Phone، Call Log، Contacts و اعلان" />

        <Button
            android:id="@+id/btnOverlayPermission"
            style="@style/Widget.Material3.Button.OutlinedButton"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_marginTop="8dp"
            android:text="۲. اجازه نمایش روی برنامه‌های دیگر (ضروری برای Poco X3)" />

        <Button
            android:id="@+id/btnMiuiBattery"
            style="@style/Widget.Material3.Button.OutlinedButton"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_marginTop="8dp"
            android:text="۳. تنظیمات Autostart، باتری و صفحه قفل شیائومی" />

        <TextView
            android:id="@+id/tvSoundPath"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_marginTop="18dp"
            android:textColor="#475569"
            android:textSize="13sp" />

        <Button
            android:id="@+id/btnPickSound"
            style="@style/Widget.Material3.Button.OutlinedButton"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_marginTop="8dp"
            android:text="انتخاب فایل صوتی دلخواه (مثل Fairyland)" />

        <LinearLayout
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_marginTop="16dp"
            android:orientation="horizontal">

            <Button
                android:id="@+id/btnTestAlert"
                android:layout_width="0dp"
                android:layout_height="wrap_content"
                android:layout_marginEnd="8dp"
                android:layout_weight="1"
                android:text="تست آلارم و روشن شدن صفحه" />

            <Button
                android:id="@+id/btnStopAlert"
                style="@style/Widget.Material3.Button.TonalButton"
                android:layout_width="0dp"
                android:layout_height="wrap_content"
                android:layout_weight="1"
                android:text="توقف تست" />
        </LinearLayout>

        <TextView
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_marginTop="22dp"
            android:text="گزارش آخرین تماس‌های بررسی‌شده (برای عیب‌یابی):"
            android:textColor="#0F172A"
            android:textSize="13sp"
            android:textStyle="bold" />

        <TextView
            android:id="@+id/tvEventLog"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_marginTop="6dp"
            android:background="#0F172A"
            android:fontFamily="monospace"
            android:padding="12dp"
            android:text="هنوز رویدادی ثبت نشده است."
            android:textColor="#E2E8F0"
            android:textDirection="ltr"
            android:textSize="11sp" />

    </LinearLayout>
</ScrollView>
`;

  const activityIncomingAlertXml = `<?xml version="1.0" encoding="utf-8"?>
<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:background="#0F172A"
    android:gravity="center"
    android:orientation="vertical"
    android:padding="28dp">

    <TextView
        android:layout_width="wrap_content"
        android:layout_height="wrap_content"
        android:text="تماس ورودی در حالت سکوت (DND)"
        android:textColor="#94A3B8"
        android:textSize="14sp" />

    <TextView
        android:id="@+id/tvAlertCaller"
        android:layout_width="wrap_content"
        android:layout_height="wrap_content"
        android:layout_marginTop="14dp"
        android:gravity="center"
        android:text="شماره ناشناس"
        android:textColor="#FFFFFF"
        android:textSize="26sp"
        android:textStyle="bold" />

    <Button
        android:id="@+id/btnDismissAlert"
        android:layout_width="match_parent"
        android:layout_height="56dp"
        android:layout_marginTop="36dp"
        android:backgroundTint="#DC2626"
        android:text="قطع صدای آلارم"
        android:textColor="#FFFFFF"
        android:textSize="16sp" />

</LinearLayout>
`;

  const stringsXml = `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <string name="app_name">DND Plus</string>
</resources>
`;

  const readmeMd = `# DND Plus — Android Call Alert (جایگزین رایگان MacroDroid)

این پروژه به صورت کامل برای باز کردن مستقیم در **Android Studio** آماده شده است.

## منطق پیاده‌سازی‌شده
- استفاده از \`BroadcastReceiver\` روی رویداد \`android.intent.action.PHONE_STATE\` به جای \`CallScreeningService\` تا تماس‌های **Private / Hidden** و شماره‌های ناشناس بدون استثنا دریافت شوند.
- اجرای سرویس پایش دائمی \`CallAlertService\` برای دور زدن محدودیت‌های پس‌زمینه اندروید ۱۲ تا ۱۴ و MIUI.
- بررسی وضعیت DND از طریق \`NotificationManager.currentInterruptionFilter\` و \`zen_mode\` شیائومی.
- پخش صدا با \`MediaPlayer\` روی کانال \`AudioAttributes.USAGE_ALARM\` و روشن کردن صفحه قفل با \`PowerManager.WakeLock\` + \`FullScreenIntent\`.

## اضافه کردن صدای دلخواه (اختیاری)
فایل صوتی خود (مثلاً \`${sanitizedSound}.mp3\`) را در مسیر زیر قرار دهید، یا مستقیماً از دکمه داخل برنامه انتخاب کنید:
\`app/src/main/res/raw/${sanitizedSound}.mp3\`

## تنظیمات ضروری روی Poco X3 (MIUI / HyperOS)
1. فعال کردن **شروع خودکار (Autostart)** در App info.
2. قرار دادن **Battery saver** روی **No restrictions (بدون محدودیت)**.
3. فعال کردن دسترسی **Display over other apps** و **Show on Lock screen**.
4. اعطای هر سه دسترسی **Phone**، **Call logs** و **Contacts** هنگام اولین اجرا.

## روش ساخت فایل APK (بدون نیاز به نصب Android Studio یا با آن)
1. **با Android Studio**: پروژه استخراج‌شده را در Android Studio باز کنید و از منوی بالا گزینه \`Build → Build Bundle(s) / APK(s) → Build APK(s)\` را بزنید.
2. **بدون نصب Android Studio (با GitHub Actions)**: فایل‌های داخل پوشه \`DndPlusCallAlert\` را در یک ریپوی GitHub آپلود کنید؛ فایل \`.github/workflows/build-apk.yml\` به صورت خودکار فایل \`app-debug.apk\` را می‌سازد و در بخش **Actions → Artifacts** در اختیارتان قرار می‌دهد.
`;

  const githubActionYml = `name: Build Android APK

on:
  push:
    branches: [ main, master ]
  workflow_dispatch:

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - name: Checkout repository
        uses: actions/checkout@v4

      - name: Set up JDK 17
        uses: actions/setup-java@v4
        with:
          java-version: '17'
          distribution: 'temurin'

      - name: Setup Gradle
        uses: gradle/actions/setup-gradle@v4
        with:
          gradle-version: '8.7'

      - name: Build Debug APK
        run: gradle assembleDebug --no-daemon

      - name: Upload APK Artifact
        uses: actions/upload-artifact@v4
        with:
          name: DndPlus-debug-apk
          path: app/build/outputs/apk/debug/app-debug.apk
`;

  return [
    {
      id: 'call_receiver',
      path: `app/src/main/java/${pkgPath}/CallReceiver.kt`,
      name: 'CallReceiver.kt',
      language: 'kotlin',
      apiTag: 'BroadcastReceiver · TelephonyManager',
      summaryFa:
        'دریافت رویداد PHONE_STATE، فیلتر Broadcast تکراری فاقد EXTRA_INCOMING_NUMBER، ثبت گزارش عیب‌یابی و اجرای آلارم در صورت ناشناس بودن تماس در DND.',
      content: callReceiverKt,
    },
    {
      id: 'alert_service',
      path: `app/src/main/java/${pkgPath}/CallAlertService.kt`,
      name: 'CallAlertService.kt',
      language: 'kotlin',
      apiTag: 'MediaPlayer · PowerManager · FullScreenIntent',
      summaryFa:
        'سرویس Foreground پایدار برای دور زدن محدودیت پس‌زمینه اندروید ۱۲+، پخش صدا با USAGE_ALARM و بیدارسازی قطعی صفحه قفل Poco X3.',
      content: callAlertServiceKt,
    },
    {
      id: 'incoming_alert_activity',
      path: `app/src/main/java/${pkgPath}/IncomingAlertActivity.kt`,
      name: 'IncomingAlertActivity.kt',
      language: 'kotlin',
      apiTag: 'LockScreen Wake UI',
      summaryFa:
        'صفحه بیدارکننده فوری با setShowWhenLocked و setTurnScreenOn برای روشن شدن قطعی صفحه قفل شیائومی.',
      content: incomingAlertActivityKt,
    },
    {
      id: 'call_tracker',
      path: `app/src/main/java/${pkgPath}/CallStateTracker.kt`,
      name: 'CallStateTracker.kt',
      language: 'kotlin',
      apiTag: 'Deduplication',
      summaryFa:
        'مدیریت وضعیت حلقه تماس (RINGING / OFFHOOK / IDLE) با قفل همزمان برای جلوگیری از زنگ خوردن دوتایی روی رویدادهای پشت‌سرهم.',
      content: callStateTrackerKt,
    },
    {
      id: 'contact_utils',
      path: `app/src/main/java/${pkgPath}/ContactUtils.kt`,
      name: 'ContactUtils.kt',
      language: 'kotlin',
      apiTag: 'ContactsContract.PhoneLookup',
      summaryFa:
        'تشخیص شماره‌های Private / Hidden (مقدار null یا خالی) و بررسی وجود شماره در دفترچه تلفن با پشتیبانی از پیش‌شماره‌های ایران.',
      content: contactUtilsKt,
    },
    {
      id: 'dnd_utils',
      path: `app/src/main/java/${pkgPath}/DndUtils.kt`,
      name: 'DndUtils.kt',
      language: 'kotlin',
      apiTag: 'NotificationManager · MIUI zen_mode',
      summaryFa:
        'بررسی دقیق وضعیت Do Not Disturb گوشی از طریق NotificationManager و همچنین کلید zen_mode مخصوص گوشی‌های شیائومی.',
      content: dndUtilsKt,
    },
    {
      id: 'call_log_store',
      path: `app/src/main/java/${pkgPath}/CallLogStore.kt`,
      name: 'CallLogStore.kt',
      language: 'kotlin',
      apiTag: 'Diagnostics Log',
      summaryFa:
        'ثبت گزارش ۱۵ رویداد آخر تماس در صفحه اصلی برنامه برای مشاهده فوری علت رد شدن یا اجرای آلارم.',
      content: callLogStoreKt,
    },
    {
      id: 'boot_receiver',
      path: `app/src/main/java/${pkgPath}/BootReceiver.kt`,
      name: 'BootReceiver.kt',
      language: 'kotlin',
      apiTag: 'Auto Restart',
      summaryFa: 'شروع مجدد خودکار سرویس پایش پس از روشن شدن گوشی.',
      content: bootReceiverKt,
    },
    {
      id: 'main_activity',
      path: `app/src/main/java/${pkgPath}/MainActivity.kt`,
      name: 'MainActivity.kt',
      language: 'kotlin',
      apiTag: 'Permissions · Audio Picker · Event Log',
      summaryFa:
        'رابط کاربری با دسترسی‌های Phone / Call Log / Contacts / Overlay، کلید انتخاب سیم‌کارت، انتخاب صدای دلخواه و نمایش زنده لاگ تماس.',
      content: mainActivityKt,
    },
    {
      id: 'manifest',
      path: 'app/src/main/AndroidManifest.xml',
      name: 'AndroidManifest.xml',
      language: 'xml',
      apiTag: 'Permissions · Receiver · Service',
      summaryFa:
        'ثبت دسترسی‌های تماس، USE_FULL_SCREEN_INTENT، SYSTEM_ALERT_WINDOW، BootReceiver و CallAlertService.',
      content: manifestXml,
    },
    {
      id: 'activity_main_xml',
      path: 'app/src/main/res/layout/activity_main.xml',
      name: 'activity_main.xml',
      language: 'xml',
      apiTag: 'UI Layout',
      summaryFa: 'لایه XML صفحه اصلی با کلید سیم‌کارت، دسترسی شیائومی و کادر گزارش زنده تماس.',
      content: activityMainXml,
    },
    {
      id: 'activity_incoming_alert_xml',
      path: 'app/src/main/res/layout/activity_incoming_alert.xml',
      name: 'activity_incoming_alert.xml',
      language: 'xml',
      apiTag: 'Alert Layout',
      summaryFa: 'لایه تمام‌صفحه بیدارکننده روی صفحه قفل با دکمه قطع آلارم.',
      content: activityIncomingAlertXml,
    },
    {
      id: 'strings_xml',
      path: 'app/src/main/res/values/strings.xml',
      name: 'strings.xml',
      language: 'xml',
      apiTag: 'Resources',
      summaryFa: 'رشته‌های پایه برنامه.',
      content: stringsXml,
    },
    {
      id: 'app_build_gradle',
      path: 'app/build.gradle.kts',
      name: 'app/build.gradle.kts',
      language: 'gradle',
      apiTag: 'Gradle App',
      summaryFa: 'تنظیمات ماژول app با minSdk 26 و targetSdk 34 سازگار با Poco X3 و اندروید ۱۴.',
      content: appBuildGradle,
    },
    {
      id: 'root_build_gradle',
      path: 'build.gradle.kts',
      name: 'build.gradle.kts',
      language: 'gradle',
      apiTag: 'Gradle Root',
      summaryFa: 'فایل تنظیمات ریشه Gradle.',
      content: rootBuildGradle,
    },
    {
      id: 'settings_gradle',
      path: 'settings.gradle.kts',
      name: 'settings.gradle.kts',
      language: 'gradle',
      apiTag: 'Gradle Settings',
      summaryFa: 'معرفی مخازن Google / Maven Central و ماژول app.',
      content: settingsGradle,
    },
    {
      id: 'gradle_properties',
      path: 'gradle.properties',
      name: 'gradle.properties',
      language: 'properties',
      apiTag: 'Gradle Config',
      summaryFa: 'تنظیمات حافظه JVM و AndroidX.',
      content: gradleProperties,
    },
    {
      id: 'github_workflow',
      path: '.github/workflows/build-apk.yml',
      name: 'build-apk.yml',
      language: 'yaml',
      apiTag: 'GitHub Actions APK',
      summaryFa: 'ساخت خودکار فایل APK در GitHub بدون نیاز به نصب Android Studio روی سیستم.',
      content: githubActionYml,
    },
    {
      id: 'readme',
      path: 'README.md',
      name: 'README.md',
      language: 'markdown',
      apiTag: 'Documentation',
      summaryFa: 'راهنمای کامل بیلد در Android Studio، ساخت APK با GitHub و تنظیمات Poco X3.',
      content: readmeMd,
    },
  ];
}
