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
      ? `// معادل دقیق تنظیمات MacroDroid: Not in mode: Allow All
        return filter != NotificationManager.INTERRUPTION_FILTER_ALL`
      : `// فقط در حالت Priority یا Alarms (در حالت سکوت کامل Total Silence زنگ نزند)
        return filter == NotificationManager.INTERRUPTION_FILTER_PRIORITY ||
            filter == NotificationManager.INTERRUPTION_FILTER_ALARMS`;

  const simFilterBlock =
    config.simFilter === 'sim1_only'
      ? `        // فیلتر اختیاری سیم‌کارت ۱ (مشابه Sim card 1 در اسکرین‌شات MacroDroid)
        if (!isMatchingSimSlot(context, intent, targetSlotIndex = 0)) {
            Log.d(TAG, "Call ignored: not on SIM 1")
            return
        }`
      : `        // همه سیم‌کارت‌ها فعال هستند (SIM 1 و SIM 2)`;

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

    <application
        android:allowBackup="true"
        android:icon="@android:drawable/sym_call_incoming"
        android:label="@string/app_name"
        android:supportsRtl="true"
        android:theme="@style/Theme.Material3.DayNight.NoActionBar">

        <activity
            android:name=".MainActivity"
            android:exported="true"
            android:showWhenLocked="true"
            android:turnScreenOn="true">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
        </activity>

        <!-- دریافت رویداد PHONE_STATE برای پوشش کامل تماس‌های Private و ناشناس -->
        <receiver
            android:name=".CallReceiver"
            android:enabled="true"
            android:exported="true">
            <intent-filter android:priority="999">
                <action android:name="android.intent.action.PHONE_STATE" />
            </intent-filter>
        </receiver>

        <!-- سرویس Foreground برای پخش پیوسته صدا با AudioAttributes.USAGE_ALARM -->
        <service
            android:name=".AlertForegroundService"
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
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.telephony.SubscriptionManager
import android.telephony.TelephonyManager
import android.util.Log
import androidx.core.content.ContextCompat
import java.util.concurrent.Executors

class CallReceiver : BroadcastReceiver() {

    companion object {
        private const val TAG = "DndPlusCallReceiver"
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
                // فیلتر Broadcast تکراری فاقد EXTRA_INCOMING_NUMBER
                // نکته: برای تماس Private کلید EXTRA_INCOMING_NUMBER در Intent وجود دارد (hasExtra = true)
                // اما مقدار رشته‌ای آن null یا خالی است.
                if (!intent.hasExtra(TelephonyManager.EXTRA_INCOMING_NUMBER)) {
                    Log.d(TAG, "Ignored legacy PHONE_STATE broadcast without EXTRA_INCOMING_NUMBER")
                    return
                }

${simFilterBlock}

                // جلوگیری از اجرای دوباره در یک تماس واحد
                if (!CallStateTracker.tryStartRingingSession()) {
                    Log.d(TAG, "Ignored duplicate RINGING broadcast within active session")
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
                // با پاسخ دادن یا قطع تماس، وضعیت ریست و آلارم بلافاصله متوقف می‌شود
                CallStateTracker.resetSession()
                AlertForegroundService.stop(context.applicationContext)
            }
        }
    }

    private fun handleIncomingCall(context: Context, incomingNumber: String?) {
        val isDndEnabled = DndUtils.isDndEnabled(context)
        if (!isDndEnabled) {
            Log.d(TAG, "DND is OFF (Allow All). Normal ringer handles call.")
            return
        }

        val isPrivateNumber = ContactUtils.isPrivateOrUnknownNumber(incomingNumber)
        val isSavedContact = if (isPrivateNumber) {
            false
        } else {
            ContactUtils.isSavedContact(context, incomingNumber)
        }

        // منطق اصلی برنامه:
        // if (isIncomingCall && isDndEnabled) {
        //     if (isPrivateNumber || !isSavedContact) {
        //         playAlarmSound()
        //         wakeScreen()
        //     }
        // }
        if (isPrivateNumber || !isSavedContact) {
            Log.i(
                TAG,
                "Triggering DND alert -> isPrivate=$isPrivateNumber, isSaved=$isSavedContact"
            )
            AlertForegroundService.start(context, incomingNumber ?: "Private Number")
        } else {
            Log.d(TAG, "Caller is a saved contact during DND. Keeping silent.")
        }
    }

    /**
     * بررسی سیم‌کارت ورودی (در دستگاه‌های دو سیم‌کارت شیائومی / Poco X3)
     * اگر رام گوشی اطلاعات اسلات را در Intent قرار ندهد، برای از دست نرفتن تماس مقدار true برمی‌گرداند.
     */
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

  const alertServiceKt = `package ${config.packageName}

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
        private const val ACTION_STOP = "${config.packageName}.ACTION_STOP_ALERT"
        private const val WAKE_DURATION_MS = ${config.wakeDurationSeconds * 1000}L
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

    /**
     * روشن کردن صفحه نمایش با PowerManager.WakeLock
     */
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

    /**
     * پخش صدای دلخواه با AudioAttributes.USAGE_ALARM تا در حالت Do Not Disturb قطع نشود.
     * اولویت پخش:
     * ۱) فایل صوتی انتخاب‌شده توسط کاربر در MainActivity
     * ۲) فایل res/raw/${sanitizedSound}.mp3 (در صورت وجود در پروژه)
     * ۳) صدای پیش‌فرض آلارم سیستم اندروید (برای اجرا بدون نیاز به فایل اضافی)
     */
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
        const val KEY_SOUND_URI = "custom_sound_uri"
    }

    private lateinit var tvStatus: TextView
    private lateinit var tvPermissions: TextView
    private lateinit var tvSoundPath: TextView
    private lateinit var switchEnable: SwitchMaterial

    private val permissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestMultiplePermissions()
    ) {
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
        switchEnable = findViewById(R.id.switchEnable)

        val prefs = getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        switchEnable.isChecked = prefs.getBoolean(KEY_ENABLED, true)
        switchEnable.setOnCheckedChangeListener { _, isChecked ->
            prefs.edit().putBoolean(KEY_ENABLED, isChecked).apply()
            updateStatusUi()
        }

        findViewById<Button>(R.id.btnGrantPermissions).setOnClickListener {
            requestRequiredPermissions()
        }

        findViewById<Button>(R.id.btnPickSound).setOnClickListener {
            pickAudioLauncher.launch(arrayOf("audio/*"))
        }

        findViewById<Button>(R.id.btnTestAlert).setOnClickListener {
            AlertForegroundService.start(this, "تست آلارم (ناشناس)")
        }

        findViewById<Button>(R.id.btnStopAlert).setOnClickListener {
            AlertForegroundService.stop(this)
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
        tvStatus.text = if (enabled) {
            "سرویس فعال است • وضعیت فعلی DND: $dndState"
        } else {
            "سرویس متوقف است • وضعیت فعلی DND: $dndState"
        }

        val missing = requiredPermissions().filter {
            ContextCompat.checkSelfPermission(this, it) != PackageManager.PERMISSION_GRANTED
        }
        tvPermissions.text = if (missing.isEmpty()) {
            "دسترسی‌های Phone، Call Log و Contacts کامل است."
        } else {
            "دسترسی‌های ناقص: \${missing.joinToString { it.substringAfterLast('.') }}"
        }

        val soundUri = prefs.getString(KEY_SOUND_URI, null)
        tvSoundPath.text = if (soundUri.isNullOrBlank()) {
            "صدای فعلی: res/raw/${sanitizedSound} یا زنگ آلارم پیش‌فرض"
        } else {
            "صدای سفارشی انتخاب شده: $soundUri"
        }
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
            android:layout_marginTop="16dp"
            android:text="فعال بودن فیلتر تماس ناشناس در حالت DND"
            android:textSize="15sp" />

        <TextView
            android:id="@+id/tvPermissions"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_marginTop="16dp"
            android:textColor="#475569"
            android:textSize="13sp" />

        <Button
            android:id="@+id/btnGrantPermissions"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_marginTop="8dp"
            android:text="اعطای دسترسی Phone، Call Log و Contacts" />

        <TextView
            android:id="@+id/tvSoundPath"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_marginTop="20dp"
            android:textColor="#475569"
            android:textSize="13sp" />

        <Button
            android:id="@+id/btnPickSound"
            style="@style/Widget.Material3.Button.OutlinedButton"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_marginTop="8dp"
            android:text="انتخاب فایل صوتی دلخواه (مثل Fairyland)" />

        <Button
            android:id="@+id/btnMiuiBattery"
            style="@style/Widget.Material3.Button.OutlinedButton"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_marginTop="12dp"
            android:text="تنظیمات برنامه و باتری (Poco X3 / MIUI)" />

        <LinearLayout
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_marginTop="20dp"
            android:orientation="horizontal">

            <Button
                android:id="@+id/btnTestAlert"
                android:layout_width="0dp"
                android:layout_height="wrap_content"
                android:layout_marginEnd="8dp"
                android:layout_weight="1"
                android:text="تست آلارم" />

            <Button
                android:id="@+id/btnStopAlert"
                style="@style/Widget.Material3.Button.TonalButton"
                android:layout_width="0dp"
                android:layout_height="wrap_content"
                android:layout_weight="1"
                android:text="توقف تست" />
        </LinearLayout>

    </LinearLayout>
</ScrollView>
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
- حذف رویداد تکراری \`PHONE_STATE\` با بررسی \`intent.hasExtra(TelephonyManager.EXTRA_INCOMING_NUMBER)\` و کلاس \`CallStateTracker\`.
- بررسی وضعیت DND از طریق \`NotificationManager.currentInterruptionFilter\`.
- بررسی ذخیره‌بودن شماره در مخاطبین از طریق \`ContactsContract.PhoneLookup\`.
- پخش صدا با \`MediaPlayer\` روی کانال \`AudioAttributes.USAGE_ALARM\` (تا در حالت DND قطع نشود) و روشن کردن صفحه با \`PowerManager.WakeLock\`.

## اضافه کردن صدای دلخواه (اختیاری)
فایل صوتی خود (مثلاً \`${sanitizedSound}.mp3\`) را در مسیر زیر قرار دهید، یا مستقیماً از دکمه داخل برنامه انتخاب کنید:
\`app/src/main/res/raw/${sanitizedSound}.mp3\`

## تنظیمات ضروری روی Poco X3 (MIUI / HyperOS)
1. فعال کردن **شروع خودکار (Autostart)** در App info.
2. قرار دادن **Battery saver** روی **No restrictions (بدون محدودیت)**.
3. اعطای هر سه دسترسی **Phone**، **Call logs** و **Contacts** هنگام اولین اجرا.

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
        'دریافت رویداد PHONE_STATE، فیلتر کردن Broadcast تکراری فاقد EXTRA_INCOMING_NUMBER، اعمال فیلتر سیم‌کارت و تصمیم‌گیری بر اساس DND و مخاطبین.',
      content: callReceiverKt,
    },
    {
      id: 'alert_service',
      path: `app/src/main/java/${pkgPath}/AlertForegroundService.kt`,
      name: 'AlertForegroundService.kt',
      language: 'kotlin',
      apiTag: 'MediaPlayer · PowerManager',
      summaryFa:
        'پخش پیوسته صدای آلارم با AudioAttributes.USAGE_ALARM (تا در سکوت DND قطع نشود) و روشن کردن صفحه با WakeLock در Foreground Service.',
      content: alertServiceKt,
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
      apiTag: 'NotificationManager',
      summaryFa:
        'بررسی دقیق وضعیت Do Not Disturb گوشی با NotificationManager.currentInterruptionFilter (معادل Not in mode: Allow All).',
      content: dndUtilsKt,
    },
    {
      id: 'main_activity',
      path: `app/src/main/java/${pkgPath}/MainActivity.kt`,
      name: 'MainActivity.kt',
      language: 'kotlin',
      apiTag: 'Permissions · Audio Picker',
      summaryFa:
        'رابط کاربری ساده برای گرفتن دسترسی‌های Phone / Call Log / Contacts، انتخاب فایل صوتی دلخواه (مثل Fairyland) و تست فوری آلارم.',
      content: mainActivityKt,
    },
    {
      id: 'manifest',
      path: 'app/src/main/AndroidManifest.xml',
      name: 'AndroidManifest.xml',
      language: 'xml',
      apiTag: 'Permissions · Receiver · Service',
      summaryFa:
        'ثبت دسترسی‌های READ_PHONE_STATE، READ_CALL_LOG، READ_CONTACTS، WAKE_LOCK و FOREGROUND_SERVICE_MEDIA_PLAYBACK.',
      content: manifestXml,
    },
    {
      id: 'activity_main_xml',
      path: 'app/src/main/res/layout/activity_main.xml',
      name: 'activity_main.xml',
      language: 'xml',
      apiTag: 'UI Layout',
      summaryFa: 'لایه XML صفحه اصلی برای کنترل وضعیت سرویس و انتخاب زنگ.',
      content: activityMainXml,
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
