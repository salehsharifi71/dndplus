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
            android:showForAllUsers="true"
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

        <!-- کاشی نوار بالای گوشی (Quick Settings Tile) برای فعال‌سازی تک‌کلیکی هنگام خواب -->
        <service
            android:name=".DndPlusTileService"
            android:exported="true"
            android:icon="@android:drawable/sym_call_incoming"
            android:label="DND Plus"
            android:permission="android.permission.BIND_QUICK_SETTINGS_TILE">
            <intent-filter>
                <action android:name="android.service.quicksettings.action.QS_TILE" />
            </intent-filter>
        </service>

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
import android.media.AudioManager
import android.os.Handler
import android.os.Looper
import android.provider.Settings
import kotlin.math.roundToInt

object DndUtils {

    /**
     * بررسی فعال بودن حالت Do Not Disturb با استفاده از NotificationManager و zen_mode شیائومی
     */
    fun isDndEnabled(context: Context): Boolean {
        val notificationManager =
            context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        val filter = notificationManager.currentInterruptionFilter
        ${dndConditionCode}
    }

    fun hasDndPolicyAccess(context: Context): Boolean {
        val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        return nm.isNotificationPolicyAccessGranted
    }

    fun setSystemDnd(context: Context, enableDnd: Boolean): Boolean {
        val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        if (!nm.isNotificationPolicyAccessGranted) return false
        return try {
            nm.setInterruptionFilter(
                if (enableDnd) {
                    NotificationManager.INTERRUPTION_FILTER_PRIORITY
                } else {
                    NotificationManager.INTERRUPTION_FILTER_ALL
                }
            )
            true
        } catch (_: Exception) {
            false
        }
    }

    fun setRingVolumePercent(context: Context, percent: Int): Boolean {
        return try {
            val audioManager = context.getSystemService(Context.AUDIO_SERVICE) as AudioManager
            val maxVol = audioManager.getStreamMaxVolume(AudioManager.STREAM_RING)
            if (maxVol <= 0) return false
            val clamped = percent.coerceIn(0, 100)
            val targetIndex = ((maxVol * clamped) / 100f).roundToInt().let { idx ->
                if (clamped > 0 && idx == 0) 1 else idx.coerceIn(0, maxVol)
            }
            audioManager.setStreamVolume(AudioManager.STREAM_RING, targetIndex, 0)
            true
        } catch (_: Exception) {
            false
        }
    }

    fun applySleepMode(context: Context, enableSleep: Boolean): Boolean {
        val appContext = context.applicationContext
        val prefs = appContext.getSharedPreferences(MainActivity.PREFS_NAME, Context.MODE_PRIVATE)
        prefs.edit().putBoolean(MainActivity.KEY_ENABLED, enableSleep).apply()

        val syncSystemDnd = prefs.getBoolean(MainActivity.KEY_SYNC_SYSTEM_DND, true)
        val autoRingVol = prefs.getBoolean(MainActivity.KEY_AUTO_RING_VOLUME, true)
        val sleepVolPercent = prefs.getInt(MainActivity.KEY_SLEEP_VOLUME_PERCENT, MainActivity.DEFAULT_SLEEP_VOLUME)
        val awakeVolPercent = prefs.getInt(MainActivity.KEY_AWAKE_VOLUME_PERCENT, MainActivity.DEFAULT_AWAKE_VOLUME)

        var dndChangedOk = true
        if (enableSleep) {
            if (autoRingVol) {
                setRingVolumePercent(appContext, sleepVolPercent)
            }
            if (syncSystemDnd) {
                dndChangedOk = setSystemDnd(appContext, enableDnd = true)
            }
            CallAlertService.startMonitor(appContext)
        } else {
            CallAlertService.stopMonitor(appContext)
            if (syncSystemDnd) {
                dndChangedOk = setSystemDnd(appContext, enableDnd = false)
            }
            if (autoRingVol) {
                setRingVolumePercent(appContext, awakeVolPercent)
                Handler(Looper.getMainLooper()).postDelayed({
                    setRingVolumePercent(appContext, awakeVolPercent)
                }, 250L)
            }
        }
        return dndChangedOk
    }

    fun getDndLabel(context: Context): String {
        val notificationManager =
            context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        val zenMode = try {
            Settings.Global.getInt(context.contentResolver, "zen_mode", 0)
        } catch (_: Exception) {
            0
        }
        val filterLabel = when (notificationManager.currentInterruptionFilter) {
            NotificationManager.INTERRUPTION_FILTER_ALL -> "Allow All"
            NotificationManager.INTERRUPTION_FILTER_PRIORITY -> "Priority Only (DND)"
            NotificationManager.INTERRUPTION_FILTER_ALARMS -> "Alarms Only (DND)"
            NotificationManager.INTERRUPTION_FILTER_NONE -> "Total Silence (DND)"
            else -> "Unknown"
        }
        return if (zenMode != 0 && notificationManager.currentInterruptionFilter == NotificationManager.INTERRUPTION_FILTER_ALL) {
            "MIUI DND فعال (zen=$zenMode)"
        } else {
            filterLabel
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
        val isServiceEnabled = prefs.getBoolean(MainActivity.KEY_ENABLED, false)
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
import android.provider.Settings
import android.telephony.TelephonyManager
import androidx.core.app.NotificationCompat
import androidx.core.content.ContextCompat

class CallAlertService : Service() {

    private var mediaPlayer: MediaPlayer? = null
    private var wakeLock: PowerManager.WakeLock? = null
    private var dynamicReceiver: CallReceiver? = null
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
        private const val MONITOR_NOTIFICATION_ID = 7070
        private const val ALERT_NOTIFICATION_ID = 7071

        private const val ACTION_MONITOR = "${config.packageName}.ACTION_MONITOR"
        private const val ACTION_TRIGGER_ALERT = "${config.packageName}.ACTION_TRIGGER_ALERT"
        private const val ACTION_STOP_ALERT = "${config.packageName}.ACTION_STOP_ALERT"
        private const val EXTRA_CALLER = "extra_caller"
        private const val ACTION_VOLUME_CHANGED = "android.media.VOLUME_CHANGED_ACTION"

        private const val WAKE_DURATION_MS = ${Math.max(config.wakeDurationSeconds, 20) * 1000}L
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
                isAlertActive = true
                alertTriggerElapsedMs = SystemClock.elapsedRealtime()
                registerAlertHardwareListeners()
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
    private fun wakeScreenAndShowUi(caller: String) {
        releaseWakeLock()
        val powerManager = getSystemService(Context.POWER_SERVICE) as PowerManager
        val flags = PowerManager.SCREEN_BRIGHT_WAKE_LOCK or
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

        val alertNotification = NotificationCompat.Builder(this, ALERT_CHANNEL_ID)
            .setSmallIcon(android.R.drawable.sym_call_incoming)
            .setContentTitle("تماس ناشناس")
            .setContentText(caller)
            .setPriority(NotificationCompat.PRIORITY_MAX)
            .setCategory(NotificationCompat.CATEGORY_ALARM)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setFullScreenIntent(fullScreenPendingIntent, true)
            .addAction(android.R.drawable.ic_media_pause, "قطع", stopPendingIntent)
            .setAutoCancel(true)
            .build()

        val nm = getSystemService(NotificationManager::class.java)
        nm.notify(ALERT_NOTIFICATION_ID, alertNotification)

        try {
            startActivity(fullScreenIntent)
        } catch (e: Exception) {
            CallLogStore.append(this, "startActivity note: \${e.javaClass.simpleName}")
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
        val autoRingVol = prefs.getBoolean(MainActivity.KEY_AUTO_RING_VOLUME, true)
        val sleepVolPercent = prefs.getInt(MainActivity.KEY_SLEEP_VOLUME_PERCENT, MainActivity.DEFAULT_SLEEP_VOLUME)
        val playerVolume = if (autoRingVol) {
            (sleepVolPercent / 100f).coerceIn(0.05f, 1.0f)
        } else {
            1.0f
        }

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
            player.setVolume(playerVolume, playerVolume)
            player.prepare()
            player.start()
            mediaPlayer = player
        } catch (e: Exception) {
            CallLogStore.append(this, "MediaPlayer error: \${e.message}")
            player.release()
        }
    }

    private fun stopActiveAlertOnly() {
        isAlertActive = false
        mainHandler.removeCallbacks(autoStopAlertRunnable)
        retryLaunchRunnable?.let { mainHandler.removeCallbacks(it) }
        retryLaunchRunnable = null
        unregisterAlertHardwareListeners()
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
            nm.deleteNotificationChannel(OLD_MONITOR_CHANNEL_ID)
            nm.deleteNotificationChannel(OLD_ALERT_CHANNEL_ID)

            val monitorChannel = NotificationChannel(
                MONITOR_CHANNEL_ID,
                "DND Plus",
                NotificationManager.IMPORTANCE_MIN
            ).apply {
                description = "پایش تماس در پس‌زمینه"
                setShowBadge(false)
                enableLights(false)
                enableVibration(false)
                setSound(null, null)
            }
            nm.createNotificationChannel(monitorChannel)

            val alertChannel = NotificationChannel(
                ALERT_CHANNEL_ID,
                "هشدار تماس ناشناس",
                NotificationManager.IMPORTANCE_HIGH
            ).apply {
                description = "نمایش فوری روی صفحه قفل و روشن کردن صفحه"
                lockscreenVisibility = Notification.VISIBILITY_PUBLIC
                enableLights(true)
                enableVibration(true)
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

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.os.Build
import android.os.Bundle
import android.view.KeyEvent
import android.view.WindowManager
import android.widget.Button
import android.widget.TextView
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat

class IncomingAlertActivity : AppCompatActivity() {

    companion object {
        const val EXTRA_CALLER_TEXT = "extra_caller_text"
        const val ACTION_CLOSE_ALERT_UI = "${config.packageName}.CLOSE_ALERT_UI"

        @Volatile
        var isVisible: Boolean = false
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
        }
        @Suppress("DEPRECATION")
        window.addFlags(
            WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED or
                WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON or
                WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON or
                WindowManager.LayoutParams.FLAG_ALLOW_LOCK_WHILE_SCREEN_ON
        )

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

    override fun onStart() {
        super.onStart()
        isVisible = true
    }

    override fun onStop() {
        isVisible = false
        super.onStop()
    }

    override fun dispatchKeyEvent(event: KeyEvent): Boolean {
        if (event.action == KeyEvent.ACTION_DOWN) {
            when (event.keyCode) {
                KeyEvent.KEYCODE_VOLUME_UP,
                KeyEvent.KEYCODE_VOLUME_DOWN,
                KeyEvent.KEYCODE_VOLUME_MUTE,
                KeyEvent.KEYCODE_HEADSETHOOK -> {
                    CallAlertService.stopAlert(this)
                    finish()
                    return true
                }
            }
        }
        return super.dispatchKeyEvent(event)
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        val caller = intent.getStringExtra(EXTRA_CALLER_TEXT) ?: "شماره ناشناس"
        findViewById<TextView>(R.id.tvAlertCaller).text = caller
    }

    override fun onDestroy() {
        isVisible = false
        try {
            unregisterReceiver(closeReceiver)
        } catch (_: Exception) {
        }
        super.onDestroy()
    }
}
`;

  const dndPlusTileServiceKt = `package ${config.packageName}

import android.content.ComponentName
import android.content.Context
import android.os.Build
import android.service.quicksettings.Tile
import android.service.quicksettings.TileService

class DndPlusTileService : TileService() {

    companion object {
        fun requestSync(context: Context) {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
                try {
                    requestListeningState(
                        context,
                        ComponentName(context, DndPlusTileService::class.java)
                    )
                } catch (_: Exception) {
                }
            }
        }
    }

    override fun onStartListening() {
        super.onStartListening()
        refreshTileState()
    }

    override fun onClick() {
        super.onClick()
        val prefs = getSharedPreferences(MainActivity.PREFS_NAME, Context.MODE_PRIVATE)
        val currentlyEnabled = prefs.getBoolean(MainActivity.KEY_ENABLED, false)
        val nextEnabled = !currentlyEnabled

        DndUtils.applySleepMode(applicationContext, enableSleep = nextEnabled)
        refreshTileState()
    }

    private fun refreshTileState() {
        val tile = qsTile ?: return
        val prefs = getSharedPreferences(MainActivity.PREFS_NAME, Context.MODE_PRIVATE)
        val isEnabled = prefs.getBoolean(MainActivity.KEY_ENABLED, false)

        tile.state = if (isEnabled) Tile.STATE_ACTIVE else Tile.STATE_INACTIVE
        tile.label = "DND Plus"
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            tile.subtitle = if (isEnabled) "حالت خواب فعال" else "خاموش"
        }
        tile.updateTile()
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
        if (prefs.getBoolean(MainActivity.KEY_ENABLED, false)) {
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
        return text.ifBlank { "هنوز تماسی ثبت نشده است." }
    }

    fun clear(context: Context) {
        context.getSharedPreferences(PREFS_LOG, Context.MODE_PRIVATE)
            .edit()
            .remove(KEY_LINES)
            .apply()
    }
}
`;

  const mainActivityKt = `package ${config.packageName}

import android.Manifest
import android.app.Activity
import android.app.NotificationManager
import android.app.StatusBarManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Color
import android.graphics.drawable.Icon
import android.media.RingtoneManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.OpenableColumns
import android.provider.Settings
import android.view.View
import android.widget.Button
import android.widget.LinearLayout
import android.widget.SeekBar
import android.widget.TextView
import android.widget.Toast
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AlertDialog
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import androidx.core.content.IntentCompat
import com.google.android.material.switchmaterial.SwitchMaterial

class MainActivity : AppCompatActivity() {

    companion object {
        const val PREFS_NAME = "dnd_plus_prefs"
        const val KEY_ENABLED = "service_enabled"
        const val KEY_SYNC_SYSTEM_DND = "sync_system_dnd"
        const val KEY_SIM1_ONLY = "sim1_only"
        const val KEY_SOUND_URI = "custom_sound_uri"
        const val KEY_SOUND_NAME = "custom_sound_name"
        const val KEY_AUTO_RING_VOLUME = "auto_ring_volume"
        const val KEY_SLEEP_VOLUME_PERCENT = "sleep_volume_percent"
        const val KEY_AWAKE_VOLUME_PERCENT = "awake_volume_percent"

        const val DEFAULT_SLEEP_VOLUME = 40
        const val DEFAULT_AWAKE_VOLUME = 100
    }

    private lateinit var tvDndBadge: TextView
    private lateinit var tvServiceTitle: TextView
    private lateinit var tvServiceSub: TextView
    private lateinit var tvSoundPath: TextView
    private lateinit var tvPermRuntimeStatus: TextView
    private lateinit var badgeRuntimePerms: TextView
    private lateinit var tvPermDndPolicyStatus: TextView
    private lateinit var badgeDndPolicyPerm: TextView
    private lateinit var tvPermOverlayStatus: TextView
    private lateinit var badgeOverlayPerm: TextView
    private lateinit var tvPermFullScreenStatus: TextView
    private lateinit var badgeFullScreenPerm: TextView
    private lateinit var dividerFullScreenPerm: View
    private lateinit var rowFullScreenPerm: LinearLayout
    private lateinit var tvEventLog: TextView
    private lateinit var switchEnable: SwitchMaterial
    private lateinit var switchSyncDnd: SwitchMaterial
    private lateinit var switchSim1Only: SwitchMaterial
    private lateinit var switchAutoVolume: SwitchMaterial
    private lateinit var layoutVolumeSliders: LinearLayout
    private lateinit var tvSleepVolumeValue: TextView
    private lateinit var seekSleepVolume: SeekBar
    private lateinit var tvAwakeVolumeValue: TextView
    private lateinit var seekAwakeVolume: SeekBar

    private var suppressMasterSwitchListener = false

    private val permissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestMultiplePermissions()
    ) {
        updateStatusUi()
        if (switchEnable.isChecked) {
            CallAlertService.startMonitor(this)
        }
    }

    private val ringtonePickerLauncher = registerForActivityResult(
        ActivityResultContracts.StartActivityForResult()
    ) { result ->
        if (result.resultCode != Activity.RESULT_OK) return@registerForActivityResult
        val data = result.data ?: return@registerForActivityResult
        val pickedUri = IntentCompat.getParcelableExtra(
            data,
            RingtoneManager.EXTRA_RINGTONE_PICKED_URI,
            Uri::class.java
        )
        val prefs = getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        if (pickedUri != null) {
            val title = try {
                RingtoneManager.getRingtone(this, pickedUri)?.getTitle(this)
            } catch (_: Exception) {
                null
            } ?: resolveFileName(pickedUri) ?: "زنگ انتخاب‌شده"

            prefs.edit()
                .putString(KEY_SOUND_URI, pickedUri.toString())
                .putString(KEY_SOUND_NAME, title)
                .apply()
            Toast.makeText(this, "صدای آلارم ذخیره شد: $title", Toast.LENGTH_SHORT).show()
        } else {
            prefs.edit()
                .remove(KEY_SOUND_URI)
                .remove(KEY_SOUND_NAME)
                .apply()
        }
        updateStatusUi()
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
            val displayName = resolveFileName(uri) ?: "فایل صوتی انتخاب‌شده"
            getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
                .edit()
                .putString(KEY_SOUND_URI, uri.toString())
                .putString(KEY_SOUND_NAME, displayName)
                .apply()
            Toast.makeText(this, "فایل صوتی ذخیره شد", Toast.LENGTH_SHORT).show()
            updateStatusUi()
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main)

        tvDndBadge = findViewById(R.id.tvDndBadge)
        tvServiceTitle = findViewById(R.id.tvServiceTitle)
        tvServiceSub = findViewById(R.id.tvServiceSub)
        tvSoundPath = findViewById(R.id.tvSoundPath)
        tvPermRuntimeStatus = findViewById(R.id.tvPermRuntimeStatus)
        badgeRuntimePerms = findViewById(R.id.badgeRuntimePerms)
        tvPermDndPolicyStatus = findViewById(R.id.tvPermDndPolicyStatus)
        badgeDndPolicyPerm = findViewById(R.id.badgeDndPolicyPerm)
        tvPermOverlayStatus = findViewById(R.id.tvPermOverlayStatus)
        badgeOverlayPerm = findViewById(R.id.badgeOverlayPerm)
        tvPermFullScreenStatus = findViewById(R.id.tvPermFullScreenStatus)
        badgeFullScreenPerm = findViewById(R.id.badgeFullScreenPerm)
        dividerFullScreenPerm = findViewById(R.id.dividerFullScreenPerm)
        rowFullScreenPerm = findViewById(R.id.rowFullScreenPerm)
        tvEventLog = findViewById(R.id.tvEventLog)
        switchEnable = findViewById(R.id.switchEnable)
        switchSyncDnd = findViewById(R.id.switchSyncDnd)
        switchSim1Only = findViewById(R.id.switchSim1Only)
        switchAutoVolume = findViewById(R.id.switchAutoVolume)
        layoutVolumeSliders = findViewById(R.id.layoutVolumeSliders)
        tvSleepVolumeValue = findViewById(R.id.tvSleepVolumeValue)
        seekSleepVolume = findViewById(R.id.seekSleepVolume)
        tvAwakeVolumeValue = findViewById(R.id.tvAwakeVolumeValue)
        seekAwakeVolume = findViewById(R.id.seekAwakeVolume)

        val prefs = getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val isEnabled = prefs.getBoolean(KEY_ENABLED, false)
        switchEnable.isChecked = isEnabled
        switchSyncDnd.isChecked = prefs.getBoolean(KEY_SYNC_SYSTEM_DND, true)
        switchSim1Only.isChecked = prefs.getBoolean(KEY_SIM1_ONLY, ${simFilterDefault})

        val autoVol = prefs.getBoolean(KEY_AUTO_RING_VOLUME, true)
        val sleepVol = prefs.getInt(KEY_SLEEP_VOLUME_PERCENT, DEFAULT_SLEEP_VOLUME).coerceIn(10, 100)
        val awakeVol = prefs.getInt(KEY_AWAKE_VOLUME_PERCENT, DEFAULT_AWAKE_VOLUME).coerceIn(10, 100)
        switchAutoVolume.isChecked = autoVol
        seekSleepVolume.progress = sleepVol - 10
        seekAwakeVolume.progress = awakeVol - 10
        tvSleepVolumeValue.text = "\${sleepVol}%"
        tvAwakeVolumeValue.text = "\${awakeVol}%"
        layoutVolumeSliders.visibility = if (autoVol) View.VISIBLE else View.GONE

        if (isEnabled) {
            CallAlertService.startMonitor(this)
        } else {
            CallAlertService.stopMonitor(this)
        }

        switchEnable.setOnCheckedChangeListener { _, isChecked ->
            if (suppressMasterSwitchListener) return@setOnCheckedChangeListener
            val ok = DndUtils.applySleepMode(this, enableSleep = isChecked)
            if (!ok && isChecked) {
                Toast.makeText(
                    this,
                    "برای تغییر خودکار DND، مجوز تغییر DND را از پایین صفحه تایید کنید",
                    Toast.LENGTH_LONG
                ).show()
            }
            DndPlusTileService.requestSync(this)
            updateStatusUi()
        }

        switchSyncDnd.setOnCheckedChangeListener { _, isChecked ->
            prefs.edit().putBoolean(KEY_SYNC_SYSTEM_DND, isChecked).apply()
            if (isChecked && !DndUtils.hasDndPolicyAccess(this)) {
                startActivity(Intent(Settings.ACTION_NOTIFICATION_POLICY_ACCESS_SETTINGS))
            }
        }

        switchSim1Only.setOnCheckedChangeListener { _, isChecked ->
            prefs.edit().putBoolean(KEY_SIM1_ONLY, isChecked).apply()
        }

        switchAutoVolume.setOnCheckedChangeListener { _, isChecked ->
            prefs.edit().putBoolean(KEY_AUTO_RING_VOLUME, isChecked).apply()
            layoutVolumeSliders.visibility = if (isChecked) View.VISIBLE else View.GONE
            if (isChecked && !DndUtils.hasDndPolicyAccess(this)) {
                Toast.makeText(
                    this,
                    "برای تغییر خودکار صدای زنگ گوشی، مجوز تغییر DND لازم است",
                    Toast.LENGTH_LONG
                ).show()
            }
        }

        seekSleepVolume.setOnSeekBarChangeListener(object : SeekBar.OnSeekBarChangeListener {
            override fun onProgressChanged(seekBar: SeekBar?, progress: Int, fromUser: Boolean) {
                val pct = (progress + 10).coerceIn(10, 100)
                tvSleepVolumeValue.text = "\${pct}%"
                if (fromUser) {
                    prefs.edit().putInt(KEY_SLEEP_VOLUME_PERCENT, pct).apply()
                }
            }

            override fun onStartTrackingTouch(seekBar: SeekBar?) {}

            override fun onStopTrackingTouch(seekBar: SeekBar?) {
                val pct = ((seekBar?.progress ?: 30) + 10).coerceIn(10, 100)
                prefs.edit().putInt(KEY_SLEEP_VOLUME_PERCENT, pct).apply()
                if (prefs.getBoolean(KEY_ENABLED, false) && prefs.getBoolean(KEY_AUTO_RING_VOLUME, true)) {
                    DndUtils.setRingVolumePercent(this@MainActivity, pct)
                }
            }
        })

        seekAwakeVolume.setOnSeekBarChangeListener(object : SeekBar.OnSeekBarChangeListener {
            override fun onProgressChanged(seekBar: SeekBar?, progress: Int, fromUser: Boolean) {
                val pct = (progress + 10).coerceIn(10, 100)
                tvAwakeVolumeValue.text = "\${pct}%"
                if (fromUser) {
                    prefs.edit().putInt(KEY_AWAKE_VOLUME_PERCENT, pct).apply()
                }
            }

            override fun onStartTrackingTouch(seekBar: SeekBar?) {}
            override fun onStopTrackingTouch(seekBar: SeekBar?) {}
        })

        findViewById<Button>(R.id.btnAddQuickTile).setOnClickListener {
            promptAddQuickTile()
        }

        findViewById<Button>(R.id.btnPickRingtone).setOnClickListener {
            openStandardRingtonePicker()
        }

        findViewById<Button>(R.id.btnPickSound).setOnClickListener {
            pickAudioLauncher.launch(arrayOf("audio/*"))
        }

        findViewById<Button>(R.id.btnResetSound).setOnClickListener {
            prefs.edit()
                .remove(KEY_SOUND_URI)
                .remove(KEY_SOUND_NAME)
                .apply()
            Toast.makeText(this, "صدای پیش‌فرض بازیابی شد", Toast.LENGTH_SHORT).show()
            updateStatusUi()
        }

        findViewById<Button>(R.id.btnTestAlert).setOnClickListener {
            CallAlertService.triggerAlert(this, "تست آلارم")
        }

        findViewById<Button>(R.id.btnStopAlert).setOnClickListener {
            CallAlertService.stopAlert(this)
        }

        findViewById<LinearLayout>(R.id.rowRuntimePerms).setOnClickListener {
            requestRequiredPermissions()
        }

        findViewById<LinearLayout>(R.id.rowDndPolicyPerm).setOnClickListener {
            startActivity(Intent(Settings.ACTION_NOTIFICATION_POLICY_ACCESS_SETTINGS))
        }

        findViewById<LinearLayout>(R.id.rowOverlayPerm).setOnClickListener {
            val intent = Intent(
                Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
                Uri.parse("package:$packageName")
            )
            startActivity(intent)
        }

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
            dividerFullScreenPerm.visibility = View.VISIBLE
            rowFullScreenPerm.visibility = View.VISIBLE
            rowFullScreenPerm.setOnClickListener {
                val intent = Intent(
                    Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT,
                    Uri.parse("package:$packageName")
                )
                startActivity(intent)
            }
        }

        findViewById<LinearLayout>(R.id.rowMiuiSettings).setOnClickListener {
            openMiuiOrAppDetails()
        }

        findViewById<TextView>(R.id.btnClearLog).setOnClickListener {
            CallLogStore.clear(this)
            updateStatusUi()
        }

        updateStatusUi()
    }

    override fun onResume() {
        super.onResume()
        val prefs = getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val enabled = prefs.getBoolean(KEY_ENABLED, false)
        if (switchEnable.isChecked != enabled) {
            suppressMasterSwitchListener = true
            switchEnable.isChecked = enabled
            suppressMasterSwitchListener = false
        }
        updateStatusUi()
    }

    private fun openStandardRingtonePicker() {
        val prefs = getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val existingUriStr = prefs.getString(KEY_SOUND_URI, null)
        val existingUri = existingUriStr?.let { Uri.parse(it) }
            ?: RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM)

        val intent = Intent(RingtoneManager.ACTION_RINGTONE_PICKER).apply {
            putExtra(RingtoneManager.EXTRA_RINGTONE_TYPE, RingtoneManager.TYPE_ALL)
            putExtra(RingtoneManager.EXTRA_RINGTONE_TITLE, "انتخاب زنگ هشدار")
            putExtra(RingtoneManager.EXTRA_RINGTONE_SHOW_DEFAULT, true)
            putExtra(RingtoneManager.EXTRA_RINGTONE_SHOW_SILENT, false)
            putExtra(RingtoneManager.EXTRA_RINGTONE_EXISTING_URI, existingUri)
        }
        try {
            ringtonePickerLauncher.launch(intent)
        } catch (_: Exception) {
            pickAudioLauncher.launch(arrayOf("audio/*"))
        }
    }

    private fun openMiuiOrAppDetails() {
        val miuiIntent = Intent("miui.intent.action.APP_PERM_EDITOR").apply {
            setClassName(
                "com.miui.securitycenter",
                "com.miui.permcenter.permissions.PermissionsEditorActivity"
            )
            putExtra("extra_pkgname", packageName)
        }
        try {
            startActivity(miuiIntent)
            return
        } catch (_: Exception) {
        }

        val fallback = Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS).apply {
            data = Uri.fromParts("package", packageName, null)
        }
        startActivity(fallback)
    }

    private fun promptAddQuickTile() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            val statusBarManager = getSystemService(StatusBarManager::class.java)
            if (statusBarManager != null) {
                statusBarManager.requestAddTileService(
                    ComponentName(this, DndPlusTileService::class.java),
                    "DND Plus",
                    Icon.createWithResource(this, android.R.drawable.sym_call_incoming),
                    mainExecutor
                ) { resultCode ->
                    val msg = when (resultCode) {
                        StatusBarManager.TILE_ADD_REQUEST_RESULT_TILE_ADDED ->
                            "دکمه DND Plus به نوار بالا اضافه شد"
                        StatusBarManager.TILE_ADD_REQUEST_RESULT_TILE_ALREADY_ADDED ->
                            "این دکمه از قبل در نوار بالا وجود دارد"
                        else ->
                            "می‌توانید از دکمه Edit در نوار بالای گوشی آن را اضافه کنید"
                    }
                    Toast.makeText(this, msg, Toast.LENGTH_SHORT).show()
                }
                return
            }
        }
        showManualTileDialog()
    }

    private fun showManualTileDialog() {
        AlertDialog.Builder(this)
            .setTitle("افزودن دکمه به نوار بالای گوشی")
            .setMessage(
                "۱. منوی بالای گوشی (کنار Wi-Fi و DND) را پایین بکشید.\\n" +
                    "۲. آیکون ویرایش (مداد / Edit) را بزنید.\\n" +
                    "۳. آیکون «DND Plus» را از پایین به بالا بکشید.\\n\\n" +
                    "از این پس هر وقت خواستید بخوابید، فقط کافیست همین یک دکمه را بزنید تا هم DND گوشی روشن شود و هم پایش تماس ناشناس شروع شود."
            )
            .setPositiveButton("متوجه شدم", null)
            .show()
    }

    private fun resolveFileName(uri: Uri): String? {
        return try {
            contentResolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)
                ?.use { cursor ->
                    if (cursor.moveToFirst()) {
                        val idx = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME)
                        if (idx >= 0) cursor.getString(idx) else null
                    } else null
                }
        } catch (_: Exception) {
            null
        }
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
        val enabled = prefs.getBoolean(KEY_ENABLED, false)
        val isDnd = DndUtils.isDndEnabled(this)

        tvDndBadge.text = if (isDnd) "DND فعال" else "حالت عادی"
        tvDndBadge.setBackgroundColor(
            Color.parseColor(if (isDnd) "#CCFBF1" else "#E2E8F0")
        )
        tvDndBadge.setTextColor(
            Color.parseColor(if (isDnd) "#0F766E" else "#334155")
        )

        if (enabled) {
            tvServiceTitle.text = "حالت خواب فعال است"
            tvServiceSub.text = "تماس‌های ناشناس در DND با آلارم پخش می‌شوند"
        } else {
            tvServiceTitle.text = "سرویس خاموش است"
            tvServiceSub.text = "در طول روز در پس‌زمینه اجرا نمی‌شود"
        }

        val missing = requiredPermissions().filter {
            ContextCompat.checkSelfPermission(this, it) != PackageManager.PERMISSION_GRANTED
        }
        if (missing.isEmpty()) {
            tvPermRuntimeStatus.text = "همه دسترسی‌ها تایید شده است"
            badgeRuntimePerms.text = "فعال"
            badgeRuntimePerms.setTextColor(Color.parseColor("#0F766E"))
        } else {
            tvPermRuntimeStatus.text = "ناقص: \${missing.joinToString { it.substringAfterLast('.') }}"
            badgeRuntimePerms.text = "نیاز به تایید"
            badgeRuntimePerms.setTextColor(Color.parseColor("#DC2626"))
        }

        val hasDndPolicy = DndUtils.hasDndPolicyAccess(this)
        if (hasDndPolicy) {
            tvPermDndPolicyStatus.text = "تغییر خودکار DND و صدای زنگ فعال است"
            badgeDndPolicyPerm.text = "فعال"
            badgeDndPolicyPerm.setTextColor(Color.parseColor("#0F766E"))
        } else {
            tvPermDndPolicyStatus.text = "برای تغییر خودکار DND و صدای زنگ لمس کنید"
            badgeDndPolicyPerm.text = "نیاز به تایید"
            badgeDndPolicyPerm.setTextColor(Color.parseColor("#D97706"))
        }

        val canOverlay = Settings.canDrawOverlays(this)
        if (canOverlay) {
            tvPermOverlayStatus.text = "مجوز نمایش روی صفحه قفل فعال است"
            badgeOverlayPerm.text = "فعال"
            badgeOverlayPerm.setTextColor(Color.parseColor("#0F766E"))
        } else {
            tvPermOverlayStatus.text = "برای روشن شدن صفحه روی شیائومی لمس کنید"
            badgeOverlayPerm.text = "غیرفعال"
            badgeOverlayPerm.setTextColor(Color.parseColor("#D97706"))
        }

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
            val nm = getSystemService(NotificationManager::class.java)
            val canFullScreen = nm.canUseFullScreenIntent()
            if (canFullScreen) {
                tvPermFullScreenStatus.text = "نمایش تمام‌صفحه روی صفحه قفل فعال است"
                badgeFullScreenPerm.text = "فعال"
                badgeFullScreenPerm.setTextColor(Color.parseColor("#0F766E"))
            } else {
                tvPermFullScreenStatus.text = "برای روشن شدن صفحه هنگام قفل لمس کنید"
                badgeFullScreenPerm.text = "غیرفعال"
                badgeFullScreenPerm.setTextColor(Color.parseColor("#D97706"))
            }
        }

        val soundName = prefs.getString(KEY_SOUND_NAME, null)
        val soundUri = prefs.getString(KEY_SOUND_URI, null)
        tvSoundPath.text = when {
            !soundName.isNullOrBlank() -> "صدای انتخابی: $soundName"
            !soundUri.isNullOrBlank() -> "فایل صوتی سفارشی انتخاب شده"
            else -> "صدای پیش‌فرض: res/raw/${sanitizedSound} یا آلارم سیستم"
        }

        tvEventLog.text = CallLogStore.readAll(this)
    }
}
`;

  const activityMainXml = `<?xml version="1.0" encoding="utf-8"?>
<ScrollView xmlns:android="http://schemas.android.com/apk/res/android"
    xmlns:app="http://schemas.android.com/apk/res-auto"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:background="#F1F5F9"
    android:fillViewport="true">

    <LinearLayout
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:orientation="vertical"
        android:paddingHorizontal="16dp"
        android:paddingTop="20dp"
        android:paddingBottom="28dp">

        <!-- Header -->
        <LinearLayout
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:gravity="center_vertical"
            android:orientation="horizontal"
            android:paddingHorizontal="4dp"
            android:paddingBottom="14dp">

            <LinearLayout
                android:layout_width="0dp"
                android:layout_height="wrap_content"
                android:layout_weight="1"
                android:orientation="vertical">

                <TextView
                    android:layout_width="wrap_content"
                    android:layout_height="wrap_content"
                    android:text="@string/app_name"
                    android:textColor="#0F172A"
                    android:textSize="22sp"
                    android:textStyle="bold" />

                <TextView
                    android:layout_width="wrap_content"
                    android:layout_height="wrap_content"
                    android:layout_marginTop="2dp"
                    android:text="فعال‌سازی سریع هنگام خواب از نوار بالای گوشی"
                    android:textColor="#64748B"
                    android:textSize="12sp" />
            </LinearLayout>

            <TextView
                android:id="@+id/tvDndBadge"
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:background="#E2E8F0"
                android:paddingHorizontal="10dp"
                android:paddingVertical="5dp"
                android:text="حالت عادی"
                android:textColor="#334155"
                android:textSize="11sp"
                android:textStyle="bold" />
        </LinearLayout>

        <!-- Card 1: Master Control, Sync DND & Quick Settings Tile -->
        <com.google.android.material.card.MaterialCardView
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            app:cardBackgroundColor="#FFFFFF"
            app:cardCornerRadius="16dp"
            app:cardElevation="0dp"
            app:strokeColor="#E2E8F0"
            app:strokeWidth="1dp">

            <LinearLayout
                android:layout_width="match_parent"
                android:layout_height="wrap_content"
                android:orientation="vertical"
                android:padding="16dp">

                <LinearLayout
                    android:layout_width="match_parent"
                    android:layout_height="wrap_content"
                    android:gravity="center_vertical"
                    android:orientation="horizontal">

                    <LinearLayout
                        android:layout_width="0dp"
                        android:layout_height="wrap_content"
                        android:layout_weight="1"
                        android:orientation="vertical">

                        <TextView
                            android:id="@+id/tvServiceTitle"
                            android:layout_width="wrap_content"
                            android:layout_height="wrap_content"
                            android:text="سرویس خاموش است (آماده خواب)"
                            android:textColor="#0F172A"
                            android:textSize="15sp"
                            android:textStyle="bold" />

                        <TextView
                            android:id="@+id/tvServiceSub"
                            android:layout_width="wrap_content"
                            android:layout_height="wrap_content"
                            android:layout_marginTop="2dp"
                            android:text="در طول روز مصرف باتری و اعلان ندارد"
                            android:textColor="#64748B"
                            android:textSize="12sp" />
                    </LinearLayout>

                    <com.google.android.material.switchmaterial.SwitchMaterial
                        android:id="@+id/switchEnable"
                        android:layout_width="wrap_content"
                        android:layout_height="wrap_content" />
                </LinearLayout>

                <View
                    android:layout_width="match_parent"
                    android:layout_height="1dp"
                    android:layout_marginVertical="12dp"
                    android:background="#F1F5F9" />

                <LinearLayout
                    android:layout_width="match_parent"
                    android:layout_height="wrap_content"
                    android:gravity="center_vertical"
                    android:orientation="horizontal">

                    <LinearLayout
                        android:layout_width="0dp"
                        android:layout_height="wrap_content"
                        android:layout_weight="1"
                        android:orientation="vertical">

                        <TextView
                            android:layout_width="wrap_content"
                            android:layout_height="wrap_content"
                            android:text="تغییر همزمان DND گوشی"
                            android:textColor="#0F172A"
                            android:textSize="14sp" />

                        <TextView
                            android:layout_width="wrap_content"
                            android:layout_height="wrap_content"
                            android:layout_marginTop="2dp"
                            android:text="با زدن دکمه DND Plus، مزاحم‌نشوید گوشی هم روشن/خاموش شود"
                            android:textColor="#64748B"
                            android:textSize="11sp" />
                    </LinearLayout>

                    <com.google.android.material.switchmaterial.SwitchMaterial
                        android:id="@+id/switchSyncDnd"
                        android:layout_width="wrap_content"
                        android:layout_height="wrap_content" />
                </LinearLayout>

                <View
                    android:layout_width="match_parent"
                    android:layout_height="1dp"
                    android:layout_marginVertical="12dp"
                    android:background="#F1F5F9" />

                <LinearLayout
                    android:layout_width="match_parent"
                    android:layout_height="wrap_content"
                    android:gravity="center_vertical"
                    android:orientation="horizontal">

                    <LinearLayout
                        android:layout_width="0dp"
                        android:layout_height="wrap_content"
                        android:layout_weight="1"
                        android:orientation="vertical">

                        <TextView
                            android:layout_width="wrap_content"
                            android:layout_height="wrap_content"
                            android:text="محدود به سیم‌کارت ۱"
                            android:textColor="#0F172A"
                            android:textSize="14sp" />

                        <TextView
                            android:layout_width="wrap_content"
                            android:layout_height="wrap_content"
                            android:layout_marginTop="2dp"
                            android:text="در صورت خاموش بودن: هر دو سیم‌کارت"
                            android:textColor="#64748B"
                            android:textSize="11sp" />
                    </LinearLayout>

                    <com.google.android.material.switchmaterial.SwitchMaterial
                        android:id="@+id/switchSim1Only"
                        android:layout_width="wrap_content"
                        android:layout_height="wrap_content" />
                </LinearLayout>

                <Button
                    android:id="@+id/btnAddQuickTile"
                    style="@style/Widget.Material3.Button.TonalButton"
                    android:layout_width="match_parent"
                    android:layout_height="wrap_content"
                    android:layout_marginTop="14dp"
                    android:text="افزودن دکمه DND Plus به منوی کشویی بالای گوشی"
                    android:textSize="13sp" />
            </LinearLayout>
        </com.google.android.material.card.MaterialCardView>

        <!-- Card 2: Alarm Sound & Auto Volume -->
        <com.google.android.material.card.MaterialCardView
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_marginTop="12dp"
            app:cardBackgroundColor="#FFFFFF"
            app:cardCornerRadius="16dp"
            app:cardElevation="0dp"
            app:strokeColor="#E2E8F0"
            app:strokeWidth="1dp">

            <LinearLayout
                android:layout_width="match_parent"
                android:layout_height="wrap_content"
                android:orientation="vertical"
                android:padding="16dp">

                <TextView
                    android:layout_width="wrap_content"
                    android:layout_height="wrap_content"
                    android:text="صدای آلارم و بلندی زنگ"
                    android:textColor="#0F172A"
                    android:textSize="15sp"
                    android:textStyle="bold" />

                <TextView
                    android:id="@+id/tvSoundPath"
                    android:layout_width="match_parent"
                    android:layout_height="wrap_content"
                    android:layout_marginTop="4dp"
                    android:ellipsize="end"
                    android:maxLines="1"
                    android:text="صدای پیش‌فرض آلارم سیستم"
                    android:textColor="#64748B"
                    android:textSize="12sp" />

                <Button
                    android:id="@+id/btnPickRingtone"
                    style="@style/Widget.Material3.Button.TonalButton"
                    android:layout_width="match_parent"
                    android:layout_height="wrap_content"
                    android:layout_marginTop="12dp"
                    android:text="انتخاب صدای زنگ / آلارم (استاندارد)"
                    android:textSize="13sp" />

                <LinearLayout
                    android:layout_width="match_parent"
                    android:layout_height="wrap_content"
                    android:layout_marginTop="6dp"
                    android:orientation="horizontal">

                    <Button
                        android:id="@+id/btnPickSound"
                        style="@style/Widget.Material3.Button.OutlinedButton"
                        android:layout_width="0dp"
                        android:layout_height="wrap_content"
                        android:layout_marginEnd="8dp"
                        android:layout_weight="1"
                        android:text="انتخاب فایل صوتی (MP3)"
                        android:textSize="12sp" />

                    <Button
                        android:id="@+id/btnResetSound"
                        style="@style/Widget.Material3.Button.OutlinedButton"
                        android:layout_width="wrap_content"
                        android:layout_height="wrap_content"
                        android:text="پیش‌فرض"
                        android:textSize="12sp" />
                </LinearLayout>

                <View
                    android:layout_width="match_parent"
                    android:layout_height="1dp"
                    android:layout_marginVertical="14dp"
                    android:background="#F1F5F9" />

                <LinearLayout
                    android:layout_width="match_parent"
                    android:layout_height="wrap_content"
                    android:gravity="center_vertical"
                    android:orientation="horizontal">

                    <LinearLayout
                        android:layout_width="0dp"
                        android:layout_height="wrap_content"
                        android:layout_weight="1"
                        android:orientation="vertical">

                        <TextView
                            android:layout_width="wrap_content"
                            android:layout_height="wrap_content"
                            android:text="تنظیم خودکار بلندی صدای زنگ"
                            android:textColor="#0F172A"
                            android:textSize="14sp" />

                        <TextView
                            android:layout_width="wrap_content"
                            android:layout_height="wrap_content"
                            android:layout_marginTop="2dp"
                            android:text="کاهش صدا هنگام روشن شدن و بازگشت پس از خاموشی"
                            android:textColor="#64748B"
                            android:textSize="11sp" />
                    </LinearLayout>

                    <com.google.android.material.switchmaterial.SwitchMaterial
                        android:id="@+id/switchAutoVolume"
                        android:layout_width="wrap_content"
                        android:layout_height="wrap_content" />
                </LinearLayout>

                <LinearLayout
                    android:id="@+id/layoutVolumeSliders"
                    android:layout_width="match_parent"
                    android:layout_height="wrap_content"
                    android:layout_marginTop="12dp"
                    android:background="#F8FAFC"
                    android:orientation="vertical"
                    android:padding="12dp">

                    <LinearLayout
                        android:layout_width="match_parent"
                        android:layout_height="wrap_content"
                        android:gravity="center_vertical"
                        android:orientation="horizontal">

                        <TextView
                            android:layout_width="0dp"
                            android:layout_height="wrap_content"
                            android:layout_weight="1"
                            android:text="بلندی صدا در حالت خواب (DND Plus روشن):"
                            android:textColor="#334155"
                            android:textSize="12sp" />

                        <TextView
                            android:id="@+id/tvSleepVolumeValue"
                            android:layout_width="wrap_content"
                            android:layout_height="wrap_content"
                            android:text="40%"
                            android:textColor="#0F766E"
                            android:textSize="13sp"
                            android:textStyle="bold" />
                    </LinearLayout>

                    <SeekBar
                        android:id="@+id/seekSleepVolume"
                        android:layout_width="match_parent"
                        android:layout_height="wrap_content"
                        android:layout_marginTop="4dp"
                        android:max="90"
                        android:progress="30" />

                    <LinearLayout
                        android:layout_width="match_parent"
                        android:layout_height="wrap_content"
                        android:layout_marginTop="10dp"
                        android:gravity="center_vertical"
                        android:orientation="horizontal">

                        <TextView
                            android:layout_width="0dp"
                            android:layout_height="wrap_content"
                            android:layout_weight="1"
                            android:text="بلندی زنگ پس از خاموش کردن:"
                            android:textColor="#334155"
                            android:textSize="12sp" />

                        <TextView
                            android:id="@+id/tvAwakeVolumeValue"
                            android:layout_width="wrap_content"
                            android:layout_height="wrap_content"
                            android:text="100%"
                            android:textColor="#0F766E"
                            android:textSize="13sp"
                            android:textStyle="bold" />
                    </LinearLayout>

                    <SeekBar
                        android:id="@+id/seekAwakeVolume"
                        android:layout_width="match_parent"
                        android:layout_height="wrap_content"
                        android:layout_marginTop="4dp"
                        android:max="90"
                        android:progress="90" />
                </LinearLayout>

                <LinearLayout
                    android:layout_width="match_parent"
                    android:layout_height="wrap_content"
                    android:layout_marginTop="12dp"
                    android:orientation="horizontal">

                    <Button
                        android:id="@+id/btnTestAlert"
                        android:layout_width="0dp"
                        android:layout_height="wrap_content"
                        android:layout_marginEnd="8dp"
                        android:layout_weight="1"
                        android:backgroundTint="#0F766E"
                        android:text="تست صدا و صفحه"
                        android:textSize="13sp" />

                    <Button
                        android:id="@+id/btnStopAlert"
                        style="@style/Widget.Material3.Button.OutlinedButton"
                        android:layout_width="wrap_content"
                        android:layout_height="wrap_content"
                        android:text="توقف"
                        android:textSize="13sp" />
                </LinearLayout>
            </LinearLayout>
        </com.google.android.material.card.MaterialCardView>

        <!-- Card 3: Permissions & MIUI Checklist -->
        <com.google.android.material.card.MaterialCardView
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_marginTop="12dp"
            app:cardBackgroundColor="#FFFFFF"
            app:cardCornerRadius="16dp"
            app:cardElevation="0dp"
            app:strokeColor="#E2E8F0"
            app:strokeWidth="1dp">

            <LinearLayout
                android:layout_width="match_parent"
                android:layout_height="wrap_content"
                android:orientation="vertical"
                android:padding="16dp">

                <TextView
                    android:layout_width="wrap_content"
                    android:layout_height="wrap_content"
                    android:text="دسترسی‌ها و تنظیمات Poco X3"
                    android:textColor="#0F172A"
                    android:textSize="15sp"
                    android:textStyle="bold" />

                <LinearLayout
                    android:id="@+id/rowRuntimePerms"
                    android:layout_width="match_parent"
                    android:layout_height="wrap_content"
                    android:layout_marginTop="12dp"
                    android:background="?attr/selectableItemBackground"
                    android:clickable="true"
                    android:focusable="true"
                    android:gravity="center_vertical"
                    android:orientation="horizontal"
                    android:paddingVertical="8dp">

                    <LinearLayout
                        android:layout_width="0dp"
                        android:layout_height="wrap_content"
                        android:layout_weight="1"
                        android:orientation="vertical">

                        <TextView
                            android:layout_width="wrap_content"
                            android:layout_height="wrap_content"
                            android:text="دسترسی تماس، گزارش تماس و مخاطبین"
                            android:textColor="#0F172A"
                            android:textSize="13sp" />

                        <TextView
                            android:id="@+id/tvPermRuntimeStatus"
                            android:layout_width="wrap_content"
                            android:layout_height="wrap_content"
                            android:layout_marginTop="2dp"
                            android:text="بررسی وضعیت..."
                            android:textColor="#64748B"
                            android:textSize="11sp" />
                    </LinearLayout>

                    <TextView
                        android:id="@+id/badgeRuntimePerms"
                        android:layout_width="wrap_content"
                        android:layout_height="wrap_content"
                        android:text="تنظیم"
                        android:textColor="#0F766E"
                        android:textSize="12sp"
                        android:textStyle="bold" />
                </LinearLayout>

                <View
                    android:layout_width="match_parent"
                    android:layout_height="1dp"
                    android:background="#F1F5F9" />

                <LinearLayout
                    android:id="@+id/rowDndPolicyPerm"
                    android:layout_width="match_parent"
                    android:layout_height="wrap_content"
                    android:background="?attr/selectableItemBackground"
                    android:clickable="true"
                    android:focusable="true"
                    android:gravity="center_vertical"
                    android:orientation="horizontal"
                    android:paddingVertical="8dp">

                    <LinearLayout
                        android:layout_width="0dp"
                        android:layout_height="wrap_content"
                        android:layout_weight="1"
                        android:orientation="vertical">

                        <TextView
                            android:layout_width="wrap_content"
                            android:layout_height="wrap_content"
                            android:text="اجازه روشن/خاموش کردن خودکار DND"
                            android:textColor="#0F172A"
                            android:textSize="13sp" />

                        <TextView
                            android:id="@+id/tvPermDndPolicyStatus"
                            android:layout_width="wrap_content"
                            android:layout_height="wrap_content"
                            android:layout_marginTop="2dp"
                            android:text="برای عملکرد تک‌کلیکی و تغییر بلندی زنگ"
                            android:textColor="#64748B"
                            android:textSize="11sp" />
                    </LinearLayout>

                    <TextView
                        android:id="@+id/badgeDndPolicyPerm"
                        android:layout_width="wrap_content"
                        android:layout_height="wrap_content"
                        android:text="تنظیم"
                        android:textColor="#0F766E"
                        android:textSize="12sp"
                        android:textStyle="bold" />
                </LinearLayout>

                <View
                    android:layout_width="match_parent"
                    android:layout_height="1dp"
                    android:background="#F1F5F9" />

                <LinearLayout
                    android:id="@+id/rowOverlayPerm"
                    android:layout_width="match_parent"
                    android:layout_height="wrap_content"
                    android:background="?attr/selectableItemBackground"
                    android:clickable="true"
                    android:focusable="true"
                    android:gravity="center_vertical"
                    android:orientation="horizontal"
                    android:paddingVertical="8dp">

                    <LinearLayout
                        android:layout_width="0dp"
                        android:layout_height="wrap_content"
                        android:layout_weight="1"
                        android:orientation="vertical">

                        <TextView
                            android:layout_width="wrap_content"
                            android:layout_height="wrap_content"
                            android:text="نمایش روی برنامه‌های دیگر (Overlay)"
                            android:textColor="#0F172A"
                            android:textSize="13sp" />

                        <TextView
                            android:id="@+id/tvPermOverlayStatus"
                            android:layout_width="wrap_content"
                            android:layout_height="wrap_content"
                            android:layout_marginTop="2dp"
                            android:text="برای روشن شدن صفحه روی شیائومی"
                            android:textColor="#64748B"
                            android:textSize="11sp" />
                    </LinearLayout>

                    <TextView
                        android:id="@+id/badgeOverlayPerm"
                        android:layout_width="wrap_content"
                        android:layout_height="wrap_content"
                        android:text="تنظیم"
                        android:textColor="#0F766E"
                        android:textSize="12sp"
                        android:textStyle="bold" />
                </LinearLayout>

                <View
                    android:id="@+id/dividerFullScreenPerm"
                    android:layout_width="match_parent"
                    android:layout_height="1dp"
                    android:background="#F1F5F9"
                    android:visibility="gone" />

                <LinearLayout
                    android:id="@+id/rowFullScreenPerm"
                    android:layout_width="match_parent"
                    android:layout_height="wrap_content"
                    android:background="?attr/selectableItemBackground"
                    android:clickable="true"
                    android:focusable="true"
                    android:gravity="center_vertical"
                    android:orientation="horizontal"
                    android:paddingVertical="8dp"
                    android:visibility="gone">

                    <LinearLayout
                        android:layout_width="0dp"
                        android:layout_height="wrap_content"
                        android:layout_weight="1"
                        android:orientation="vertical">

                        <TextView
                            android:layout_width="wrap_content"
                            android:layout_height="wrap_content"
                            android:text="مجوز اعلان تمام‌صفحه (Full Screen)"
                            android:textColor="#0F172A"
                            android:textSize="13sp" />

                        <TextView
                            android:id="@+id/tvPermFullScreenStatus"
                            android:layout_width="wrap_content"
                            android:layout_height="wrap_content"
                            android:layout_marginTop="2dp"
                            android:text="برای بیدار کردن صفحه قفل در اندروید ۱۴"
                            android:textColor="#64748B"
                            android:textSize="11sp" />
                    </LinearLayout>

                    <TextView
                        android:id="@+id/badgeFullScreenPerm"
                        android:layout_width="wrap_content"
                        android:layout_height="wrap_content"
                        android:text="تنظیم"
                        android:textColor="#0F766E"
                        android:textSize="12sp"
                        android:textStyle="bold" />
                </LinearLayout>

                <View
                    android:layout_width="match_parent"
                    android:layout_height="1dp"
                    android:background="#F1F5F9" />

                <LinearLayout
                    android:id="@+id/rowMiuiSettings"
                    android:layout_width="match_parent"
                    android:layout_height="wrap_content"
                    android:background="?attr/selectableItemBackground"
                    android:clickable="true"
                    android:focusable="true"
                    android:gravity="center_vertical"
                    android:orientation="horizontal"
                    android:paddingVertical="8dp">

                    <LinearLayout
                        android:layout_width="0dp"
                        android:layout_height="wrap_content"
                        android:layout_weight="1"
                        android:orientation="vertical">

                        <TextView
                            android:layout_width="wrap_content"
                            android:layout_height="wrap_content"
                            android:text="مجوزهای ویژه شیائومی (روشن شدن صفحه قفل)"
                            android:textColor="#0F172A"
                            android:textSize="13sp" />

                        <TextView
                            android:layout_width="wrap_content"
                            android:layout_height="wrap_content"
                            android:layout_marginTop="2dp"
                            android:text="Show on Lock screen و Display pop-up windows while in background را فعال کنید"
                            android:textColor="#64748B"
                            android:textSize="11sp" />
                    </LinearLayout>

                    <TextView
                        android:layout_width="wrap_content"
                        android:layout_height="wrap_content"
                        android:text="باز کردن"
                        android:textColor="#0F766E"
                        android:textSize="12sp"
                        android:textStyle="bold" />
                </LinearLayout>
            </LinearLayout>
        </com.google.android.material.card.MaterialCardView>

        <!-- Card 4: Call Event Log -->
        <com.google.android.material.card.MaterialCardView
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_marginTop="12dp"
            app:cardBackgroundColor="#FFFFFF"
            app:cardCornerRadius="16dp"
            app:cardElevation="0dp"
            app:strokeColor="#E2E8F0"
            app:strokeWidth="1dp">

            <LinearLayout
                android:layout_width="match_parent"
                android:layout_height="wrap_content"
                android:orientation="vertical"
                android:padding="16dp">

                <LinearLayout
                    android:layout_width="match_parent"
                    android:layout_height="wrap_content"
                    android:gravity="center_vertical"
                    android:orientation="horizontal">

                    <TextView
                        android:layout_width="0dp"
                        android:layout_height="wrap_content"
                        android:layout_weight="1"
                        android:text="گزارش رویدادها"
                        android:textColor="#0F172A"
                        android:textSize="14sp"
                        android:textStyle="bold" />

                    <TextView
                        android:id="@+id/btnClearLog"
                        android:layout_width="wrap_content"
                        android:layout_height="wrap_content"
                        android:padding="4dp"
                        android:text="پاک کردن"
                        android:textColor="#64748B"
                        android:textSize="12sp" />
                </LinearLayout>

                <TextView
                    android:id="@+id/tvEventLog"
                    android:layout_width="match_parent"
                    android:layout_height="wrap_content"
                    android:layout_marginTop="8dp"
                    android:background="#0F172A"
                    android:fontFamily="monospace"
                    android:padding="12dp"
                    android:text="هنوز تماسی ثبت نشده است."
                    android:textColor="#CBD5E1"
                    android:textDirection="ltr"
                    android:textSize="11sp" />
            </LinearLayout>
        </com.google.android.material.card.MaterialCardView>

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
        android:background="#1E293B"
        android:paddingHorizontal="14dp"
        android:paddingVertical="6dp"
        android:text="تماس ورودی در حالت سکوت"
        android:textColor="#94A3B8"
        android:textSize="12sp" />

    <TextView
        android:id="@+id/tvAlertCaller"
        android:layout_width="wrap_content"
        android:layout_height="wrap_content"
        android:layout_marginTop="20dp"
        android:gravity="center"
        android:text="شماره ناشناس"
        android:textColor="#F8FAFC"
        android:textSize="28sp"
        android:textStyle="bold" />

    <TextView
        android:layout_width="wrap_content"
        android:layout_height="wrap_content"
        android:layout_marginTop="8dp"
        android:text="مخاطب ذخیره شده نیست"
        android:textColor="#94A3B8"
        android:textSize="13sp" />

    <TextView
        android:layout_width="wrap_content"
        android:layout_height="wrap_content"
        android:layout_marginTop="16dp"
        android:gravity="center"
        android:text="برای قطع صدا کلید پاور، ولوم یا دکمه زیر را بزنید"
        android:textColor="#64748B"
        android:textSize="12sp" />

    <Button
        android:id="@+id/btnDismissAlert"
        android:layout_width="match_parent"
        android:layout_height="56dp"
        android:layout_marginTop="28dp"
        android:backgroundTint="#DC2626"
        android:text="قطع آلارم"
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
      id: 'dnd_plus_tile',
      path: `app/src/main/java/${pkgPath}/DndPlusTileService.kt`,
      name: 'DndPlusTileService.kt',
      language: 'kotlin',
      apiTag: 'TileService · Quick Settings',
      summaryFa:
        'افزودن دکمه DND Plus به منوی کشویی بالای گوشی برای روشن/خاموش کردن همزمان DND و پایش تماس فقط در زمان خواب.',
      content: dndPlusTileServiceKt,
    },
    {
      id: 'boot_receiver',
      path: `app/src/main/java/${pkgPath}/BootReceiver.kt`,
      name: 'BootReceiver.kt',
      language: 'kotlin',
      apiTag: 'Auto Restart',
      summaryFa: 'شروع مجدد خودکار سرویس در صورت فعال بودن وضعیت خواب پیش از ری‌استارت.',
      content: bootReceiverKt,
    },
    {
      id: 'main_activity',
      path: `app/src/main/java/${pkgPath}/MainActivity.kt`,
      name: 'MainActivity.kt',
      language: 'kotlin',
      apiTag: 'Quick Tile · DND Policy · Audio Picker',
      summaryFa:
        'رابط کاربری مدرن با امکان افزودن دکمه به نوار بالا، هماهنگ‌سازی DND، مجوزها، انتخاب صدای دلخواه و گزارش زنده تماس.',
      content: mainActivityKt,
    },
    {
      id: 'manifest',
      path: 'app/src/main/AndroidManifest.xml',
      name: 'AndroidManifest.xml',
      language: 'xml',
      apiTag: 'Permissions · TileService · Service',
      summaryFa:
        'ثبت دسترسی‌های تماس، USE_FULL_SCREEN_INTENT، SYSTEM_ALERT_WINDOW، DndPlusTileService و CallAlertService.',
      content: manifestXml,
    },
    {
      id: 'activity_main_xml',
      path: 'app/src/main/res/layout/activity_main.xml',
      name: 'activity_main.xml',
      language: 'xml',
      apiTag: 'UI Layout',
      summaryFa: 'لایه XML صفحه اصلی با کارت‌های Material 3، دکمه Quick Settings و چک‌لیست مجوزها.',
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
