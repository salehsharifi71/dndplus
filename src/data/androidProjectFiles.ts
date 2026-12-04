export type DndScope = 'not_allow_all' | 'priority_and_alarms' | 'always';
export type SimFilter = 'all' | 'sim1' | 'sim2';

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
  simFilter: 'all',
  soundResourceName: 'fairyland',
  wakeDurationSeconds: 45,
};

export function generateAndroidProjectFiles(config: ProjectConfig): AndroidProjectFile[] {
  const pkgPath = config.packageName.replace(/\./g, '/');
  const sanitizedSound = config.soundResourceName.toLowerCase().replace(/[^a-z0-9_]/g, '') || 'fairyland';

  const appPrefsKt = `package ${config.packageName}

import android.Manifest
import android.content.Context
import android.content.SharedPreferences
import android.os.Build

object AppPrefs {
    const val PREFS_NAME = "dnd_plus_prefs"

    const val KEY_ENABLED = "service_enabled"
    const val KEY_SYNC_SYSTEM_DND = "sync_system_dnd"
    const val KEY_DND_SCOPE = "dnd_scope"
    const val KEY_SIM_FILTER = "sim_filter"
    private const val LEGACY_KEY_SIM1_ONLY = "sim1_only"

    // Call rules
    const val KEY_CALL_ENABLED = "call_enabled"
    const val KEY_CALL_PRIVATE = "call_alert_private"
    const val KEY_CALL_UNKNOWN_MOBILE = "call_alert_unknown_mobile"
    const val KEY_CALL_UNKNOWN_LANDLINE = "call_alert_unknown_landline"
    const val KEY_CALL_UNKNOWN_SERVICE = "call_alert_unknown_service"
    const val KEY_CALL_STARRED_CONTACTS = "call_alert_starred_contacts"
    const val KEY_CALL_SAVED_CONTACTS = "call_alert_saved_contacts"

    // SMS rules
    const val KEY_SMS_ENABLED = "sms_enabled"
    const val KEY_SMS_STARRED_CONTACTS = "sms_alert_starred_contacts"
    const val KEY_SMS_SAVED_CONTACTS = "sms_alert_saved_contacts"
    const val KEY_SMS_UNKNOWN_MOBILE = "sms_alert_unknown_mobile"
    const val KEY_SMS_UNKNOWN_LANDLINE = "sms_alert_unknown_landline"
    const val KEY_SMS_UNKNOWN_SERVICE = "sms_alert_unknown_service"
    const val KEY_SMS_ALERT_MODE = "sms_alert_mode"

    // Audio & Behavior
    const val KEY_SOUND_URI = "custom_sound_uri"
    const val KEY_SOUND_NAME = "custom_sound_name"
    const val KEY_AUTO_RING_VOLUME = "auto_ring_volume"
    const val KEY_SLEEP_VOLUME_PERCENT = "sleep_volume_percent"
    const val KEY_AWAKE_VOLUME_PERCENT = "awake_volume_percent"
    const val KEY_ALARM_DURATION_SEC = "alarm_duration_sec"
    const val KEY_WAKE_SCREEN = "wake_screen"
    const val KEY_ALERT_VIBRATE = "alert_vibrate"
    const val KEY_HARDWARE_KEY_DISMISS = "hardware_key_dismiss"

    // Enumerations
    const val SIM_ALL = "all"
    const val SIM_1_ONLY = "sim1"
    const val SIM_2_ONLY = "sim2"

    const val DND_SCOPE_NOT_ALLOW_ALL = "not_allow_all"
    const val DND_SCOPE_PRIORITY_ALARMS = "priority_and_alarms"
    const val DND_SCOPE_ALWAYS = "always"

    const val SMS_MODE_CHIME = "chime"
    const val SMS_MODE_ALARM = "alarm"

    const val DEFAULT_SLEEP_VOLUME = 40
    const val DEFAULT_AWAKE_VOLUME = 100
    const val DEFAULT_ALARM_DURATION_SEC = ${config.wakeDurationSeconds}

    fun prefs(context: Context): SharedPreferences =
        context.applicationContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)

    fun isEnabled(context: Context): Boolean =
        prefs(context).getBoolean(KEY_ENABLED, false)

    fun isSyncSystemDnd(context: Context): Boolean =
        prefs(context).getBoolean(KEY_SYNC_SYSTEM_DND, true)

    fun getDndScope(context: Context): String =
        prefs(context).getString(KEY_DND_SCOPE, "${config.dndScope}") ?: "${config.dndScope}"

    fun getSimFilter(context: Context): String {
        val p = prefs(context)
        val stored = p.getString(KEY_SIM_FILTER, null)
        if (stored != null) return stored
        return if (p.getBoolean(LEGACY_KEY_SIM1_ONLY, false)) SIM_1_ONLY else "${config.simFilter}"
    }

    fun isCallEnabled(context: Context): Boolean =
        prefs(context).getBoolean(KEY_CALL_ENABLED, true)

    fun isCallCategoryEnabled(context: Context, category: CallerCategory): Boolean {
        val p = prefs(context)
        if (!p.getBoolean(KEY_CALL_ENABLED, true)) return false
        return when (category) {
            CallerCategory.PRIVATE -> p.getBoolean(KEY_CALL_PRIVATE, true)
            CallerCategory.UNKNOWN_MOBILE -> p.getBoolean(KEY_CALL_UNKNOWN_MOBILE, true)
            CallerCategory.UNKNOWN_LANDLINE -> p.getBoolean(KEY_CALL_UNKNOWN_LANDLINE, true)
            CallerCategory.UNKNOWN_SERVICE -> p.getBoolean(KEY_CALL_UNKNOWN_SERVICE, true)
            CallerCategory.STARRED_CONTACT ->
                p.getBoolean(KEY_CALL_STARRED_CONTACTS, false) || p.getBoolean(KEY_CALL_SAVED_CONTACTS, false)
            CallerCategory.SAVED_CONTACT -> p.getBoolean(KEY_CALL_SAVED_CONTACTS, false)
        }
    }

    fun isSmsEnabled(context: Context): Boolean =
        prefs(context).getBoolean(KEY_SMS_ENABLED, false)

    fun isSmsCategoryEnabled(context: Context, category: CallerCategory): Boolean {
        val p = prefs(context)
        if (!p.getBoolean(KEY_SMS_ENABLED, false)) return false
        return when (category) {
            CallerCategory.PRIVATE -> p.getBoolean(KEY_SMS_UNKNOWN_SERVICE, false)
            CallerCategory.UNKNOWN_MOBILE -> p.getBoolean(KEY_SMS_UNKNOWN_MOBILE, true)
            CallerCategory.UNKNOWN_LANDLINE -> p.getBoolean(KEY_SMS_UNKNOWN_LANDLINE, false)
            CallerCategory.UNKNOWN_SERVICE -> p.getBoolean(KEY_SMS_UNKNOWN_SERVICE, false)
            CallerCategory.STARRED_CONTACT ->
                p.getBoolean(KEY_SMS_STARRED_CONTACTS, true) || p.getBoolean(KEY_SMS_SAVED_CONTACTS, true)
            CallerCategory.SAVED_CONTACT -> p.getBoolean(KEY_SMS_SAVED_CONTACTS, true)
        }
    }

    fun getSmsAlertMode(context: Context): String =
        prefs(context).getString(KEY_SMS_ALERT_MODE, SMS_MODE_CHIME) ?: SMS_MODE_CHIME

    fun isAutoRingVolume(context: Context): Boolean =
        prefs(context).getBoolean(KEY_AUTO_RING_VOLUME, true)

    fun getSleepVolumePercent(context: Context): Int =
        prefs(context).getInt(KEY_SLEEP_VOLUME_PERCENT, DEFAULT_SLEEP_VOLUME).coerceIn(10, 100)

    fun getAwakeVolumePercent(context: Context): Int =
        prefs(context).getInt(KEY_AWAKE_VOLUME_PERCENT, DEFAULT_AWAKE_VOLUME).coerceIn(10, 100)

    fun getAlarmDurationSec(context: Context): Int =
        prefs(context).getInt(KEY_ALARM_DURATION_SEC, DEFAULT_ALARM_DURATION_SEC).coerceIn(10, 120)

    fun isWakeScreenEnabled(context: Context): Boolean =
        prefs(context).getBoolean(KEY_WAKE_SCREEN, true)

    fun isAlertVibrateEnabled(context: Context): Boolean =
        prefs(context).getBoolean(KEY_ALERT_VIBRATE, true)

    fun isHardwareKeyDismissEnabled(context: Context): Boolean =
        prefs(context).getBoolean(KEY_HARDWARE_KEY_DISMISS, true)

    fun isContactsPermissionNeeded(context: Context): Boolean {
        val p = prefs(context)
        val callNeedsContacts = p.getBoolean(KEY_CALL_ENABLED, true) && run {
            val priv = p.getBoolean(KEY_CALL_PRIVATE, true)
            val mob = p.getBoolean(KEY_CALL_UNKNOWN_MOBILE, true)
            val land = p.getBoolean(KEY_CALL_UNKNOWN_LANDLINE, true)
            val srv = p.getBoolean(KEY_CALL_UNKNOWN_SERVICE, true)
            val starred = p.getBoolean(KEY_CALL_STARRED_CONTACTS, false)
            val saved = p.getBoolean(KEY_CALL_SAVED_CONTACTS, false)
            !(priv && mob && land && srv && starred && saved) && (priv || mob || land || srv || starred || saved)
        }
        val smsNeedsContacts = p.getBoolean(KEY_SMS_ENABLED, false) && run {
            val mob = p.getBoolean(KEY_SMS_UNKNOWN_MOBILE, true)
            val land = p.getBoolean(KEY_SMS_UNKNOWN_LANDLINE, false)
            val srv = p.getBoolean(KEY_SMS_UNKNOWN_SERVICE, false)
            val starred = p.getBoolean(KEY_SMS_STARRED_CONTACTS, true)
            val saved = p.getBoolean(KEY_SMS_SAVED_CONTACTS, true)
            !(mob && land && srv && starred && saved) && (mob || land || srv || starred || saved)
        }
        return callNeedsContacts || smsNeedsContacts
    }

    /**
     * فهرست دسترسی‌های زمان اجرا که دقیقاً بر اساس گزینه‌های فعال‌شده توسط کاربر محاسبه می‌شود
     */
    fun getRequiredRuntimePermissions(context: Context): List<String> {
        val list = mutableListOf<String>()
        if (isCallEnabled(context)) {
            list.add(Manifest.permission.READ_PHONE_STATE)
            list.add(Manifest.permission.READ_CALL_LOG)
        }
        if (isSmsEnabled(context)) {
            list.add(Manifest.permission.RECEIVE_SMS)
        }
        if (isContactsPermissionNeeded(context)) {
            list.add(Manifest.permission.READ_CONTACTS)
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            list.add(Manifest.permission.POST_NOTIFICATIONS)
        }
        return list.distinct()
    }
}
`;

  const simUtilsKt = `package ${config.packageName}

import android.Manifest
import android.annotation.SuppressLint
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.telephony.SubscriptionManager
import androidx.core.content.ContextCompat

object SimUtils {

    @SuppressLint("MissingPermission")
    @Suppress("DEPRECATION")
    fun resolveSimSlotIndex(context: Context, intent: Intent): Int? {
        val extras = intent.extras ?: return null

        val directSlot = when {
            extras.containsKey("slot") -> extras.getInt("slot", -1)
            extras.containsKey("simId") -> extras.getInt("simId", -1)
            extras.containsKey("phone") -> extras.getInt("phone", -1)
            extras.containsKey("android.telephony.extra.SLOT_INDEX") ->
                extras.getInt("android.telephony.extra.SLOT_INDEX", -1)
            else -> -1
        }
        if (directSlot >= 0) {
            return directSlot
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
                    context.getSystemService(Context.TELEPHONY_SUBSCRIPTION_SERVICE) as? SubscriptionManager
                val info = subManager?.getActiveSubscriptionInfo(subId)
                if (info != null) {
                    return info.simSlotIndex
                }
            }
        }
        return null
    }

    fun isMatchingSimFilter(context: Context, intent: Intent): Boolean {
        val filter = AppPrefs.getSimFilter(context)
        if (filter == AppPrefs.SIM_ALL) return true
        val slotIndex = resolveSimSlotIndex(context, intent) ?: return true
        return when (filter) {
            AppPrefs.SIM_1_ONLY -> slotIndex == 0
            AppPrefs.SIM_2_ONLY -> slotIndex == 1
            else -> true
        }
    }
}
`;

  const callStateTrackerKt = `package ${config.packageName}

object CallStateTracker {

    @Volatile
    private var isRingingSessionActive = false

    @Volatile
    private var lastTriggerTimestampMs = 0L

    @Volatile
    private var lastSmsKey = ""

    @Volatile
    private var lastSmsTimestampMs = 0L

    private const val DUPLICATE_WINDOW_MS = 4000L
    private const val SMS_DUPLICATE_WINDOW_MS = 3000L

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

    @Synchronized
    fun tryStartSmsSession(sender: String?, body: String): Boolean {
        val now = System.currentTimeMillis()
        val key = "\${sender.orEmpty()}|\${body.hashCode()}"
        if (key == lastSmsKey && (now - lastSmsTimestampMs) < SMS_DUPLICATE_WINDOW_MS) {
            return false
        }
        lastSmsKey = key
        lastSmsTimestampMs = now
        return true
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

enum class CallerCategory(val labelFa: String) {
    PRIVATE("شماره Private / مخفی"),
    STARRED_CONTACT("مخاطب برگزیده"),
    SAVED_CONTACT("مخاطب ذخیره‌شده"),
    UNKNOWN_MOBILE("موبایل ناشناس"),
    UNKNOWN_LANDLINE("تلفن ثابت ناشناس"),
    UNKNOWN_SERVICE("خدماتی / بین‌الملل")
}

data class CallerClassification(
    val category: CallerCategory,
    val displayName: String?
)

object ContactUtils {

    fun isPrivateOrUnknownNumber(rawNumber: String?): Boolean {
        if (rawNumber.isNullOrBlank()) return true
        val normalized = rawNumber.trim().lowercase()
        return normalized == "unknown" ||
            normalized == "private" ||
            normalized == "private number" ||
            normalized == "restricted" ||
            normalized == "anonymous" ||
            normalized == "blocked" ||
            normalized == "withheld" ||
            normalized == "-1" ||
            normalized == "-2"
    }

    fun classifyCaller(context: Context, rawNumber: String?): CallerClassification {
        if (isPrivateOrUnknownNumber(rawNumber)) {
            return CallerClassification(CallerCategory.PRIVATE, null)
        }

        val contactInfo = lookupContactInfo(context, rawNumber)
        if (contactInfo != null) {
            val category = if (contactInfo.starred) {
                CallerCategory.STARRED_CONTACT
            } else {
                CallerCategory.SAVED_CONTACT
            }
            return CallerClassification(category, contactInfo.name)
        }

        return CallerClassification(classifyUnknownNumber(rawNumber), null)
    }

    private data class ContactMatch(val name: String?, val starred: Boolean)

    private fun lookupContactInfo(context: Context, phoneNumber: String?): ContactMatch? {
        if (phoneNumber.isNullOrBlank()) return null

        val hasPermission = ContextCompat.checkSelfPermission(
            context,
            Manifest.permission.READ_CONTACTS
        ) == PackageManager.PERMISSION_GRANTED
        if (!hasPermission) return null

        val lookupUri: Uri = Uri.withAppendedPath(
            ContactsContract.PhoneLookup.CONTENT_FILTER_URI,
            Uri.encode(phoneNumber)
        )

        val projection = arrayOf(
            ContactsContract.PhoneLookup._ID,
            ContactsContract.PhoneLookup.DISPLAY_NAME,
            ContactsContract.PhoneLookup.STARRED
        )
        return try {
            context.contentResolver.query(lookupUri, projection, null, null, null)?.use { cursor ->
                var found = false
                var bestName: String? = null
                var isStarred = false
                while (cursor.moveToNext()) {
                    found = true
                    if (bestName.isNullOrBlank()) {
                        bestName = cursor.getString(1)
                    }
                    if (cursor.getInt(2) == 1) {
                        isStarred = true
                    }
                }
                if (found) ContactMatch(bestName, isStarred) else null
            }
        } catch (_: SecurityException) {
            null
        } catch (_: Exception) {
            null
        }
    }

    fun classifyUnknownNumber(rawNumber: String?): CallerCategory {
        if (isPrivateOrUnknownNumber(rawNumber)) return CallerCategory.PRIVATE

        val trimmed = normalizePersianDigits(rawNumber!!.trim())
        if (trimmed.any { it.isLetter() }) {
            return CallerCategory.UNKNOWN_SERVICE
        }

        val hasPlus = trimmed.startsWith("+")
        val digits = trimmed.filter { it.isDigit() }
        if (digits.isEmpty()) return CallerCategory.UNKNOWN_SERVICE

        val isForeignInternational = (hasPlus && !digits.startsWith("98")) ||
            (digits.startsWith("00") && !digits.startsWith("0098"))
        if (isForeignInternational) {
            return CallerCategory.UNKNOWN_SERVICE
        }

        val local = when {
            digits.startsWith("0098") && digits.length >= 12 -> "0" + digits.substring(4)
            digits.startsWith("98") && digits.length >= 11 -> "0" + digits.substring(2)
            else -> digits
        }

        // موبایل ایران (09xxxxxxxxx یا 9xxxxxxxxx به‌جز کد هوشمند 909)
        if ((local.startsWith("09") && local.length in 10..11) ||
            (local.startsWith("9") && !local.startsWith("909") && local.length == 10)
        ) {
            return CallerCategory.UNKNOWN_MOBILE
        }

        // تلفن ثابت ایران (0xx... یا شماره 7/8 رقمی محلی یا 909...)
        if ((local.startsWith("0") && local.length >= 2 && local[1] in '1'..'8' && local.length in 9..11) ||
            (!local.startsWith("0") && !local.startsWith("1") && local.length in 7..8) ||
            (local.startsWith("909") && local.length == 10)
        ) {
            return CallerCategory.UNKNOWN_LANDLINE
        }

        return CallerCategory.UNKNOWN_SERVICE
    }

    private fun normalizePersianDigits(input: String): String {
        val sb = StringBuilder(input.length)
        for (ch in input) {
            when (ch) {
                in '۰'..'۹' -> sb.append(('0'.code + (ch.code - '۰'.code)).toChar())
                in '٠'..'٩' -> sb.append(('0'.code + (ch.code - '٠'.code)).toChar())
                else -> sb.append(ch)
            }
        }
        return sb.toString()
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

    fun isDndEnabled(context: Context): Boolean {
        val notificationManager =
            context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        val filter = notificationManager.currentInterruptionFilter
        val isStandardDnd = filter != NotificationManager.INTERRUPTION_FILTER_ALL

        val isMiuiZen = try {
            Settings.Global.getInt(context.contentResolver, "zen_mode", 0) != 0
        } catch (_: Exception) {
            false
        }

        return isStandardDnd || isMiuiZen
    }

    fun isConditionMet(context: Context): Boolean {
        val scope = AppPrefs.getDndScope(context)
        if (scope == AppPrefs.DND_SCOPE_ALWAYS) return true

        val notificationManager =
            context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        val filter = notificationManager.currentInterruptionFilter

        return when (scope) {
            AppPrefs.DND_SCOPE_PRIORITY_ALARMS -> {
                filter == NotificationManager.INTERRUPTION_FILTER_PRIORITY ||
                    filter == NotificationManager.INTERRUPTION_FILTER_ALARMS
            }
            else -> isDndEnabled(context)
        }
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
        AppPrefs.prefs(appContext).edit().putBoolean(AppPrefs.KEY_ENABLED, enableSleep).apply()

        val syncSystemDnd = AppPrefs.isSyncSystemDnd(appContext)
        val autoRingVol = AppPrefs.isAutoRingVolume(appContext)
        val sleepVolPercent = AppPrefs.getSleepVolumePercent(appContext)
        val awakeVolPercent = AppPrefs.getAwakeVolumePercent(appContext)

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

  const callReceiverKt = `package ${config.packageName}

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.telephony.TelephonyManager
import java.util.concurrent.Executors

class CallReceiver : BroadcastReceiver() {

    companion object {
        private val executor = Executors.newSingleThreadExecutor()
    }

    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action != TelephonyManager.ACTION_PHONE_STATE_CHANGED) return
        if (!AppPrefs.isEnabled(context)) return

        val state = intent.getStringExtra(TelephonyManager.EXTRA_STATE) ?: return

        when (state) {
            TelephonyManager.EXTRA_STATE_RINGING -> {
                if (!AppPrefs.isCallEnabled(context)) return

                val hasNumberExtra = intent.hasExtra(TelephonyManager.EXTRA_INCOMING_NUMBER)
                if (!hasNumberExtra) {
                    CallLogStore.append(context, "RINGING [بدون شماره] رد شد (منتظر Broadcast دوم)")
                    return
                }

                if (!SimUtils.isMatchingSimFilter(context, intent)) {
                    val slot = SimUtils.resolveSimSlotIndex(context, intent)
                    val simLabel = if (slot != null) "سیم‌کارت \${slot + 1}" else "سیم‌کارت دیگر"
                    CallLogStore.append(context, "CALL SKIP -> $simLabel مطابق فیلتر انتخابی نبود")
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
        if (!DndUtils.isConditionMet(context)) {
            CallLogStore.append(context, "CALL SKIP (\${incomingNumber ?: "Private"}) -> شرط DND برقرار نبود")
            return
        }

        val classification = ContactUtils.classifyCaller(context, incomingNumber)
        val shouldAlert = AppPrefs.isCallCategoryEnabled(context, classification.category)

        val displayCaller = when {
            !classification.displayName.isNullOrBlank() && !incomingNumber.isNullOrBlank() ->
                "\${classification.displayName}\\n$incomingNumber"
            !classification.displayName.isNullOrBlank() ->
                classification.displayName
            !incomingNumber.isNullOrBlank() ->
                incomingNumber
            else ->
                "شماره Private / مخفی"
        }

        val shortCaller = classification.displayName ?: incomingNumber ?: "Private"

        if (shouldAlert) {
            CallLogStore.append(context, "CALL ALARM -> $shortCaller [\${classification.category.labelFa}]")
            CallAlertService.triggerCallAlert(context, displayCaller, classification.category.labelFa)
        } else {
            CallLogStore.append(context, "CALL SILENT -> $shortCaller [\${classification.category.labelFa}]")
        }
    }
}
`;

  const smsReceiverKt = `package ${config.packageName}

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.provider.Telephony
import java.util.concurrent.Executors

class SmsReceiver : BroadcastReceiver() {

    companion object {
        private val executor = Executors.newSingleThreadExecutor()
    }

    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action != Telephony.Sms.Intents.SMS_RECEIVED_ACTION) return
        if (!AppPrefs.isEnabled(context) || !AppPrefs.isSmsEnabled(context)) return

        if (!SimUtils.isMatchingSimFilter(context, intent)) {
            val slot = SimUtils.resolveSimSlotIndex(context, intent)
            val simLabel = if (slot != null) "سیم‌کارت \${slot + 1}" else "سیم‌کارت دیگر"
            CallLogStore.append(context, "SMS SKIP -> $simLabel مطابق فیلتر انتخابی نبود")
            return
        }

        val messages = try {
            Telephony.Sms.Intents.getMessagesFromIntent(intent)
        } catch (_: Exception) {
            null
        }
        if (messages.isNullOrEmpty()) return

        val sender = messages.firstOrNull()?.displayOriginatingAddress
            ?: messages.firstOrNull()?.originatingAddress
        val body = messages.joinToString(separator = "") { msg ->
            msg.displayMessageBody ?: msg.messageBody ?: ""
        }.trim()

        if (!CallStateTracker.tryStartSmsSession(sender, body)) {
            return
        }

        val pendingResult = goAsync()
        executor.execute {
            try {
                handleIncomingSms(context.applicationContext, sender, body)
            } finally {
                pendingResult.finish()
            }
        }
    }

    private fun handleIncomingSms(context: Context, sender: String?, body: String) {
        if (!DndUtils.isConditionMet(context)) {
            CallLogStore.append(context, "SMS SKIP (\${sender ?: "ناشناس"}) -> شرط DND برقرار نبود")
            return
        }

        val classification = ContactUtils.classifyCaller(context, sender)
        val shouldNotify = AppPrefs.isSmsCategoryEnabled(context, classification.category)

        val displaySender = when {
            !classification.displayName.isNullOrBlank() && !sender.isNullOrBlank() ->
                "\${classification.displayName} ($sender)"
            !classification.displayName.isNullOrBlank() ->
                classification.displayName
            !sender.isNullOrBlank() ->
                sender
            else ->
                "فرستنده ناشناس"
        }

        if (!shouldNotify) {
            CallLogStore.append(context, "SMS SILENT -> $displaySender [\${classification.category.labelFa}]")
            return
        }

        val mode = AppPrefs.getSmsAlertMode(context)
        val isFullAlarm = mode == AppPrefs.SMS_MODE_ALARM
        val preview = body.take(120).ifBlank { "پیامک جدید دریافت شد" }

        CallLogStore.append(
            context,
            "SMS \${if (isFullAlarm) "ALARM" else "CHIME"} -> $displaySender [\${classification.category.labelFa}]"
        )
        CallAlertService.triggerSmsAlert(
            context = context,
            senderDisplay = displaySender,
            categoryLabel = classification.category.labelFa,
            preview = preview,
            fullAlarm = isFullAlarm
        )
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

        private const val ACTION_MONITOR = "${config.packageName}.ACTION_MONITOR"
        private const val ACTION_TRIGGER_CALL_ALERT = "${config.packageName}.ACTION_TRIGGER_CALL_ALERT"
        private const val ACTION_TRIGGER_SMS_ALERT = "${config.packageName}.ACTION_TRIGGER_SMS_ALERT"
        private const val ACTION_STOP_ALERT = "${config.packageName}.ACTION_STOP_ALERT"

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
                CallLogStore.append(context, "startMonitor failed: \${e.javaClass.simpleName}")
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
                CallLogStore.append(context, "triggerCallAlert error: \${e.javaClass.simpleName}")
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
                CallLogStore.append(context, "triggerSmsAlert error: \${e.javaClass.simpleName}")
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
            .setContentText(caller.replace("\\n", " · "))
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
            CallLogStore.append(this, "MediaPlayer error: \${e.message}")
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
        const val EXTRA_BADGE_TEXT = "extra_badge_text"
        const val EXTRA_CATEGORY_TEXT = "extra_category_text"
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
        bindIntentData(intent)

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

    private fun bindIntentData(intent: Intent) {
        val caller = intent.getStringExtra(EXTRA_CALLER_TEXT) ?: "شماره ناشناس"
        val badge = intent.getStringExtra(EXTRA_BADGE_TEXT) ?: "تماس ورودی در حالت خواب"
        val category = intent.getStringExtra(EXTRA_CATEGORY_TEXT) ?: "مطابق قوانین هشدار شما"

        findViewById<TextView>(R.id.tvAlertBadge).text = badge
        findViewById<TextView>(R.id.tvAlertCaller).text = caller
        findViewById<TextView>(R.id.tvAlertCategory).text = category

        findViewById<TextView>(R.id.tvDismissHint).text =
            if (AppPrefs.isHardwareKeyDismissEnabled(this)) {
                "برای قطع صدا کلید پاور، ولوم یا دکمه زیر را بزنید"
            } else {
                "برای قطع صدا دکمه زیر را لمس کنید"
            }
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
        if (AppPrefs.isHardwareKeyDismissEnabled(this) && event.action == KeyEvent.ACTION_DOWN) {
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
        bindIntentData(intent)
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
        val currentlyEnabled = AppPrefs.isEnabled(this)
        val nextEnabled = !currentlyEnabled

        DndUtils.applySleepMode(applicationContext, enableSleep = nextEnabled)
        refreshTileState()
    }

    private fun refreshTileState() {
        val tile = qsTile ?: return
        val isEnabled = AppPrefs.isEnabled(this)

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
        if (AppPrefs.isEnabled(context)) {
            CallAlertService.startMonitor(context.applicationContext)
        }
    }
}
`;

  const mainActivityKt = `package ${config.packageName}

import android.Manifest
import android.app.Activity
import android.app.NotificationManager
import android.app.StatusBarManager
import android.content.ComponentName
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
import com.google.android.material.button.MaterialButtonToggleGroup
import com.google.android.material.switchmaterial.SwitchMaterial

class MainActivity : AppCompatActivity() {

    private lateinit var tvDndBadge: TextView
    private lateinit var tvServiceTitle: TextView
    private lateinit var tvServiceSub: TextView
    private lateinit var switchEnable: SwitchMaterial
    private lateinit var switchSyncDnd: SwitchMaterial
    private lateinit var toggleSimFilter: MaterialButtonToggleGroup
    private lateinit var toggleDndScope: MaterialButtonToggleGroup
    private lateinit var tvDndScopeDesc: TextView

    // Call filters
    private lateinit var switchCallEnabled: SwitchMaterial
    private lateinit var layoutCallOptions: LinearLayout
    private lateinit var switchCallPrivate: SwitchMaterial
    private lateinit var switchCallUnknownMobile: SwitchMaterial
    private lateinit var switchCallUnknownLandline: SwitchMaterial
    private lateinit var switchCallUnknownService: SwitchMaterial
    private lateinit var switchCallStarred: SwitchMaterial
    private lateinit var switchCallSaved: SwitchMaterial

    // SMS filters
    private lateinit var switchSmsEnabled: SwitchMaterial
    private lateinit var layoutSmsOptions: LinearLayout
    private lateinit var toggleSmsMode: MaterialButtonToggleGroup
    private lateinit var switchSmsStarred: SwitchMaterial
    private lateinit var switchSmsSaved: SwitchMaterial
    private lateinit var switchSmsUnknownMobile: SwitchMaterial
    private lateinit var switchSmsUnknownLandline: SwitchMaterial
    private lateinit var switchSmsUnknownService: SwitchMaterial

    // Audio & Behavior
    private lateinit var tvSoundPath: TextView
    private lateinit var switchAutoVolume: SwitchMaterial
    private lateinit var layoutVolumeSliders: LinearLayout
    private lateinit var tvSleepVolumeValue: TextView
    private lateinit var seekSleepVolume: SeekBar
    private lateinit var tvAwakeVolumeValue: TextView
    private lateinit var seekAwakeVolume: SeekBar
    private lateinit var tvAlarmDurationValue: TextView
    private lateinit var seekAlarmDuration: SeekBar
    private lateinit var switchWakeScreen: SwitchMaterial
    private lateinit var switchVibrate: SwitchMaterial
    private lateinit var switchHardwareDismiss: SwitchMaterial

    // Permissions & Log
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
        val prefs = AppPrefs.prefs(this)
        if (pickedUri != null) {
            val title = try {
                RingtoneManager.getRingtone(this, pickedUri)?.getTitle(this)
            } catch (_: Exception) {
                null
            } ?: resolveFileName(pickedUri) ?: "زنگ انتخاب‌شده"

            prefs.edit()
                .putString(AppPrefs.KEY_SOUND_URI, pickedUri.toString())
                .putString(AppPrefs.KEY_SOUND_NAME, title)
                .apply()
            Toast.makeText(this, "صدای آلارم ذخیره شد: $title", Toast.LENGTH_SHORT).show()
        } else {
            prefs.edit()
                .remove(AppPrefs.KEY_SOUND_URI)
                .remove(AppPrefs.KEY_SOUND_NAME)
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
            AppPrefs.prefs(this)
                .edit()
                .putString(AppPrefs.KEY_SOUND_URI, uri.toString())
                .putString(AppPrefs.KEY_SOUND_NAME, displayName)
                .apply()
            Toast.makeText(this, "فایل صوتی ذخیره شد", Toast.LENGTH_SHORT).show()
            updateStatusUi()
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main)

        bindViews()
        loadInitialState()
        bindListeners()
        updateStatusUi()
    }

    private fun bindViews() {
        tvDndBadge = findViewById(R.id.tvDndBadge)
        tvServiceTitle = findViewById(R.id.tvServiceTitle)
        tvServiceSub = findViewById(R.id.tvServiceSub)
        switchEnable = findViewById(R.id.switchEnable)
        switchSyncDnd = findViewById(R.id.switchSyncDnd)
        toggleSimFilter = findViewById(R.id.toggleSimFilter)
        toggleDndScope = findViewById(R.id.toggleDndScope)
        tvDndScopeDesc = findViewById(R.id.tvDndScopeDesc)

        switchCallEnabled = findViewById(R.id.switchCallEnabled)
        layoutCallOptions = findViewById(R.id.layoutCallOptions)
        switchCallPrivate = findViewById(R.id.switchCallPrivate)
        switchCallUnknownMobile = findViewById(R.id.switchCallUnknownMobile)
        switchCallUnknownLandline = findViewById(R.id.switchCallUnknownLandline)
        switchCallUnknownService = findViewById(R.id.switchCallUnknownService)
        switchCallStarred = findViewById(R.id.switchCallStarred)
        switchCallSaved = findViewById(R.id.switchCallSaved)

        switchSmsEnabled = findViewById(R.id.switchSmsEnabled)
        layoutSmsOptions = findViewById(R.id.layoutSmsOptions)
        toggleSmsMode = findViewById(R.id.toggleSmsMode)
        switchSmsStarred = findViewById(R.id.switchSmsStarred)
        switchSmsSaved = findViewById(R.id.switchSmsSaved)
        switchSmsUnknownMobile = findViewById(R.id.switchSmsUnknownMobile)
        switchSmsUnknownLandline = findViewById(R.id.switchSmsUnknownLandline)
        switchSmsUnknownService = findViewById(R.id.switchSmsUnknownService)

        tvSoundPath = findViewById(R.id.tvSoundPath)
        switchAutoVolume = findViewById(R.id.switchAutoVolume)
        layoutVolumeSliders = findViewById(R.id.layoutVolumeSliders)
        tvSleepVolumeValue = findViewById(R.id.tvSleepVolumeValue)
        seekSleepVolume = findViewById(R.id.seekSleepVolume)
        tvAwakeVolumeValue = findViewById(R.id.tvAwakeVolumeValue)
        seekAwakeVolume = findViewById(R.id.seekAwakeVolume)
        tvAlarmDurationValue = findViewById(R.id.tvAlarmDurationValue)
        seekAlarmDuration = findViewById(R.id.seekAlarmDuration)
        switchWakeScreen = findViewById(R.id.switchWakeScreen)
        switchVibrate = findViewById(R.id.switchVibrate)
        switchHardwareDismiss = findViewById(R.id.switchHardwareDismiss)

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
    }

    private fun loadInitialState() {
        val prefs = AppPrefs.prefs(this)
        val isEnabled = AppPrefs.isEnabled(this)

        switchEnable.isChecked = isEnabled
        switchSyncDnd.isChecked = AppPrefs.isSyncSystemDnd(this)

        val simCheckId = when (AppPrefs.getSimFilter(this)) {
            AppPrefs.SIM_1_ONLY -> R.id.btnSim1
            AppPrefs.SIM_2_ONLY -> R.id.btnSim2
            else -> R.id.btnSimAll
        }
        toggleSimFilter.check(simCheckId)

        val dndScope = AppPrefs.getDndScope(this)
        val dndCheckId = when (dndScope) {
            AppPrefs.DND_SCOPE_PRIORITY_ALARMS -> R.id.btnDndPriority
            AppPrefs.DND_SCOPE_ALWAYS -> R.id.btnDndAlways
            else -> R.id.btnDndAny
        }
        toggleDndScope.check(dndCheckId)
        updateDndScopeDescription(dndScope)

        val callEnabled = AppPrefs.isCallEnabled(this)
        switchCallEnabled.isChecked = callEnabled
        layoutCallOptions.visibility = if (callEnabled) View.VISIBLE else View.GONE
        switchCallPrivate.isChecked = prefs.getBoolean(AppPrefs.KEY_CALL_PRIVATE, true)
        switchCallUnknownMobile.isChecked = prefs.getBoolean(AppPrefs.KEY_CALL_UNKNOWN_MOBILE, true)
        switchCallUnknownLandline.isChecked = prefs.getBoolean(AppPrefs.KEY_CALL_UNKNOWN_LANDLINE, true)
        switchCallUnknownService.isChecked = prefs.getBoolean(AppPrefs.KEY_CALL_UNKNOWN_SERVICE, true)
        switchCallStarred.isChecked = prefs.getBoolean(AppPrefs.KEY_CALL_STARRED_CONTACTS, false)
        switchCallSaved.isChecked = prefs.getBoolean(AppPrefs.KEY_CALL_SAVED_CONTACTS, false)

        val smsEnabled = AppPrefs.isSmsEnabled(this)
        switchSmsEnabled.isChecked = smsEnabled
        layoutSmsOptions.visibility = if (smsEnabled) View.VISIBLE else View.GONE
        toggleSmsMode.check(
            if (AppPrefs.getSmsAlertMode(this) == AppPrefs.SMS_MODE_ALARM) R.id.btnSmsAlarm else R.id.btnSmsChime
        )
        switchSmsStarred.isChecked = prefs.getBoolean(AppPrefs.KEY_SMS_STARRED_CONTACTS, true)
        switchSmsSaved.isChecked = prefs.getBoolean(AppPrefs.KEY_SMS_SAVED_CONTACTS, true)
        switchSmsUnknownMobile.isChecked = prefs.getBoolean(AppPrefs.KEY_SMS_UNKNOWN_MOBILE, true)
        switchSmsUnknownLandline.isChecked = prefs.getBoolean(AppPrefs.KEY_SMS_UNKNOWN_LANDLINE, false)
        switchSmsUnknownService.isChecked = prefs.getBoolean(AppPrefs.KEY_SMS_UNKNOWN_SERVICE, false)

        val autoVol = AppPrefs.isAutoRingVolume(this)
        val sleepVol = AppPrefs.getSleepVolumePercent(this)
        val awakeVol = AppPrefs.getAwakeVolumePercent(this)
        switchAutoVolume.isChecked = autoVol
        seekSleepVolume.progress = sleepVol - 10
        seekAwakeVolume.progress = awakeVol - 10
        tvSleepVolumeValue.text = "\${sleepVol}%"
        tvAwakeVolumeValue.text = "\${awakeVol}%"
        layoutVolumeSliders.visibility = if (autoVol) View.VISIBLE else View.GONE

        val durationSec = AppPrefs.getAlarmDurationSec(this)
        seekAlarmDuration.progress = ((durationSec - 10) / 5).coerceIn(0, 22)
        tvAlarmDurationValue.text = "$durationSec ثانیه"

        switchWakeScreen.isChecked = AppPrefs.isWakeScreenEnabled(this)
        switchVibrate.isChecked = AppPrefs.isAlertVibrateEnabled(this)
        switchHardwareDismiss.isChecked = AppPrefs.isHardwareKeyDismissEnabled(this)

        if (isEnabled) {
            CallAlertService.startMonitor(this)
        } else {
            CallAlertService.stopMonitor(this)
        }
    }

    private fun bindListeners() {
        val prefs = AppPrefs.prefs(this)

        switchEnable.setOnCheckedChangeListener { _, isChecked ->
            if (suppressMasterSwitchListener) return@setOnCheckedChangeListener
            if (isChecked) {
                requestMissingPermissionsIfNeeded()
            }
            val ok = DndUtils.applySleepMode(this, enableSleep = isChecked)
            if (!ok && isChecked) {
                Toast.makeText(
                    this,
                    "برای تغییر خودکار DND، مجوز تغییر DND را در پایین صفحه تایید کنید",
                    Toast.LENGTH_LONG
                ).show()
            }
            DndPlusTileService.requestSync(this)
            updateStatusUi()
        }

        switchSyncDnd.setOnCheckedChangeListener { _, isChecked ->
            prefs.edit().putBoolean(AppPrefs.KEY_SYNC_SYSTEM_DND, isChecked).apply()
            if (isChecked && !DndUtils.hasDndPolicyAccess(this)) {
                startActivity(Intent(Settings.ACTION_NOTIFICATION_POLICY_ACCESS_SETTINGS))
            }
        }

        toggleSimFilter.addOnButtonCheckedListener { _, checkedId, isChecked ->
            if (!isChecked) return@addOnButtonCheckedListener
            val value = when (checkedId) {
                R.id.btnSim1 -> AppPrefs.SIM_1_ONLY
                R.id.btnSim2 -> AppPrefs.SIM_2_ONLY
                else -> AppPrefs.SIM_ALL
            }
            prefs.edit().putString(AppPrefs.KEY_SIM_FILTER, value).apply()
        }

        toggleDndScope.addOnButtonCheckedListener { _, checkedId, isChecked ->
            if (!isChecked) return@addOnButtonCheckedListener
            val scope = when (checkedId) {
                R.id.btnDndPriority -> AppPrefs.DND_SCOPE_PRIORITY_ALARMS
                R.id.btnDndAlways -> AppPrefs.DND_SCOPE_ALWAYS
                else -> AppPrefs.DND_SCOPE_NOT_ALLOW_ALL
            }
            prefs.edit().putString(AppPrefs.KEY_DND_SCOPE, scope).apply()
            updateDndScopeDescription(scope)
        }

        // Call switches
        switchCallEnabled.setOnCheckedChangeListener { _, isChecked ->
            prefs.edit().putBoolean(AppPrefs.KEY_CALL_ENABLED, isChecked).apply()
            layoutCallOptions.visibility = if (isChecked) View.VISIBLE else View.GONE
            if (isChecked) requestMissingPermissionsIfNeeded()
            updateStatusUi()
        }

        bindPrefSwitch(switchCallPrivate, AppPrefs.KEY_CALL_PRIVATE, checkContacts = true)
        bindPrefSwitch(switchCallUnknownMobile, AppPrefs.KEY_CALL_UNKNOWN_MOBILE, checkContacts = true)
        bindPrefSwitch(switchCallUnknownLandline, AppPrefs.KEY_CALL_UNKNOWN_LANDLINE, checkContacts = true)
        bindPrefSwitch(switchCallUnknownService, AppPrefs.KEY_CALL_UNKNOWN_SERVICE, checkContacts = true)
        bindPrefSwitch(switchCallStarred, AppPrefs.KEY_CALL_STARRED_CONTACTS, checkContacts = true)
        switchCallSaved.setOnCheckedChangeListener { _, isChecked ->
            prefs.edit().putBoolean(AppPrefs.KEY_CALL_SAVED_CONTACTS, isChecked).apply()
            if (isChecked && !switchCallStarred.isChecked) {
                switchCallStarred.isChecked = true
            }
            requestMissingPermissionsIfNeeded()
            updateStatusUi()
        }

        // SMS switches
        switchSmsEnabled.setOnCheckedChangeListener { _, isChecked ->
            prefs.edit().putBoolean(AppPrefs.KEY_SMS_ENABLED, isChecked).apply()
            layoutSmsOptions.visibility = if (isChecked) View.VISIBLE else View.GONE
            if (isChecked) requestMissingPermissionsIfNeeded()
            updateStatusUi()
        }

        toggleSmsMode.addOnButtonCheckedListener { _, checkedId, isChecked ->
            if (!isChecked) return@addOnButtonCheckedListener
            val mode = if (checkedId == R.id.btnSmsAlarm) AppPrefs.SMS_MODE_ALARM else AppPrefs.SMS_MODE_CHIME
            prefs.edit().putString(AppPrefs.KEY_SMS_ALERT_MODE, mode).apply()
        }

        bindPrefSwitch(switchSmsStarred, AppPrefs.KEY_SMS_STARRED_CONTACTS, checkContacts = true)
        switchSmsSaved.setOnCheckedChangeListener { _, isChecked ->
            prefs.edit().putBoolean(AppPrefs.KEY_SMS_SAVED_CONTACTS, isChecked).apply()
            if (isChecked && !switchSmsStarred.isChecked) {
                switchSmsStarred.isChecked = true
            }
            requestMissingPermissionsIfNeeded()
            updateStatusUi()
        }
        bindPrefSwitch(switchSmsUnknownMobile, AppPrefs.KEY_SMS_UNKNOWN_MOBILE, checkContacts = true)
        bindPrefSwitch(switchSmsUnknownLandline, AppPrefs.KEY_SMS_UNKNOWN_LANDLINE, checkContacts = true)
        bindPrefSwitch(switchSmsUnknownService, AppPrefs.KEY_SMS_UNKNOWN_SERVICE, checkContacts = true)

        // Volume & audio behavior
        switchAutoVolume.setOnCheckedChangeListener { _, isChecked ->
            prefs.edit().putBoolean(AppPrefs.KEY_AUTO_RING_VOLUME, isChecked).apply()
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
                    prefs.edit().putInt(AppPrefs.KEY_SLEEP_VOLUME_PERCENT, pct).apply()
                }
            }

            override fun onStartTrackingTouch(seekBar: SeekBar?) {}

            override fun onStopTrackingTouch(seekBar: SeekBar?) {
                val pct = ((seekBar?.progress ?: 30) + 10).coerceIn(10, 100)
                prefs.edit().putInt(AppPrefs.KEY_SLEEP_VOLUME_PERCENT, pct).apply()
                if (AppPrefs.isEnabled(this@MainActivity) && AppPrefs.isAutoRingVolume(this@MainActivity)) {
                    DndUtils.setRingVolumePercent(this@MainActivity, pct)
                }
            }
        })

        seekAwakeVolume.setOnSeekBarChangeListener(object : SeekBar.OnSeekBarChangeListener {
            override fun onProgressChanged(seekBar: SeekBar?, progress: Int, fromUser: Boolean) {
                val pct = (progress + 10).coerceIn(10, 100)
                tvAwakeVolumeValue.text = "\${pct}%"
                if (fromUser) {
                    prefs.edit().putInt(AppPrefs.KEY_AWAKE_VOLUME_PERCENT, pct).apply()
                }
            }

            override fun onStartTrackingTouch(seekBar: SeekBar?) {}
            override fun onStopTrackingTouch(seekBar: SeekBar?) {}
        })

        seekAlarmDuration.setOnSeekBarChangeListener(object : SeekBar.OnSeekBarChangeListener {
            override fun onProgressChanged(seekBar: SeekBar?, progress: Int, fromUser: Boolean) {
                val sec = (10 + progress * 5).coerceIn(10, 120)
                tvAlarmDurationValue.text = "$sec ثانیه"
                if (fromUser) {
                    prefs.edit().putInt(AppPrefs.KEY_ALARM_DURATION_SEC, sec).apply()
                }
            }

            override fun onStartTrackingTouch(seekBar: SeekBar?) {}
            override fun onStopTrackingTouch(seekBar: SeekBar?) {}
        })

        switchWakeScreen.setOnCheckedChangeListener { _, isChecked ->
            prefs.edit().putBoolean(AppPrefs.KEY_WAKE_SCREEN, isChecked).apply()
        }
        switchVibrate.setOnCheckedChangeListener { _, isChecked ->
            prefs.edit().putBoolean(AppPrefs.KEY_ALERT_VIBRATE, isChecked).apply()
        }
        switchHardwareDismiss.setOnCheckedChangeListener { _, isChecked ->
            prefs.edit().putBoolean(AppPrefs.KEY_HARDWARE_KEY_DISMISS, isChecked).apply()
        }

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
                .remove(AppPrefs.KEY_SOUND_URI)
                .remove(AppPrefs.KEY_SOUND_NAME)
                .apply()
            Toast.makeText(this, "صدای پیش‌فرض بازیابی شد", Toast.LENGTH_SHORT).show()
            updateStatusUi()
        }

        findViewById<Button>(R.id.btnTestAlert).setOnClickListener {
            CallAlertService.triggerAlert(this, "تست آلارم DND Plus")
        }

        findViewById<Button>(R.id.btnStopAlert).setOnClickListener {
            CallAlertService.stopAlert(this)
        }

        findViewById<LinearLayout>(R.id.rowRuntimePerms).setOnClickListener {
            requestRequiredPermissions(showAlreadyGrantedToast = true)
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

        findViewById<LinearLayout>(R.id.rowDeviceSettings).setOnClickListener {
            openDeviceOrAppDetails()
        }

        findViewById<TextView>(R.id.btnClearLog).setOnClickListener {
            CallLogStore.clear(this)
            updateStatusUi()
        }
    }

    private fun bindPrefSwitch(
        switchView: SwitchMaterial,
        prefKey: String,
        checkContacts: Boolean
    ) {
        switchView.setOnCheckedChangeListener { _, isChecked ->
            AppPrefs.prefs(this).edit().putBoolean(prefKey, isChecked).apply()
            if (checkContacts) {
                requestMissingPermissionsIfNeeded()
            }
            updateStatusUi()
        }
    }

    private fun updateDndScopeDescription(scope: String) {
        tvDndScopeDesc.text = when (scope) {
            AppPrefs.DND_SCOPE_PRIORITY_ALARMS ->
                "فقط در حالت Priority یا Alarms (در سکوت کامل Total Silence زنگ نزند)"
            AppPrefs.DND_SCOPE_ALWAYS ->
                "تا زمانی که DND Plus روشن است اجرا می‌شود، حتی اگر DND گوشی خاموش باشد"
            else ->
                "هر زمان DND گوشی روشن باشد (غیر از حالت عادی Allow All)"
        }
    }

    override fun onResume() {
        super.onResume()
        val enabled = AppPrefs.isEnabled(this)
        if (switchEnable.isChecked != enabled) {
            suppressMasterSwitchListener = true
            switchEnable.isChecked = enabled
            suppressMasterSwitchListener = false
        }
        updateStatusUi()
    }

    private fun openStandardRingtonePicker() {
        val existingUriStr = AppPrefs.prefs(this).getString(AppPrefs.KEY_SOUND_URI, null)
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

    private fun openDeviceOrAppDetails() {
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
                    "از این پس هر وقت خواستید بخوابید، کافیست همین یک دکمه را بزنید تا DND و قوانین شما فعال شود."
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

    private fun permissionDisplayName(permission: String): String {
        return when (permission) {
            Manifest.permission.READ_PHONE_STATE -> "وضعیت تماس"
            Manifest.permission.READ_CALL_LOG -> "گزارش تماس (تشخیص شماره)"
            Manifest.permission.RECEIVE_SMS -> "دریافت پیامک"
            Manifest.permission.READ_CONTACTS -> "مخاطبین"
            Manifest.permission.POST_NOTIFICATIONS -> "نمایش اعلان"
            else -> permission.substringAfterLast('.')
        }
    }

    private fun requestMissingPermissionsIfNeeded() {
        requestRequiredPermissions(showAlreadyGrantedToast = false)
    }

    private fun requestRequiredPermissions(showAlreadyGrantedToast: Boolean) {
        val required = AppPrefs.getRequiredRuntimePermissions(this)
        val missing = required.filter {
            ContextCompat.checkSelfPermission(this, it) != PackageManager.PERMISSION_GRANTED
        }
        if (missing.isEmpty()) {
            if (showAlreadyGrantedToast) {
                Toast.makeText(this, "همه دسترسی‌های مورد نیاز فعال هستند", Toast.LENGTH_SHORT).show()
            }
        } else {
            permissionLauncher.launch(missing.toTypedArray())
        }
    }

    private fun updateStatusUi() {
        val prefs = AppPrefs.prefs(this)
        val enabled = AppPrefs.isEnabled(this)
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
            tvServiceSub.text = buildActiveSummary()
        } else {
            tvServiceTitle.text = "سرویس خاموش است"
            tvServiceSub.text = "در طول روز در پس‌زمینه اجرا نمی‌شود"
        }

        val required = AppPrefs.getRequiredRuntimePermissions(this)
        val missing = required.filter {
            ContextCompat.checkSelfPermission(this, it) != PackageManager.PERMISSION_GRANTED
        }
        when {
            required.isEmpty() -> {
                tvPermRuntimeStatus.text = "با تنظیمات فعلی هیچ دسترسی فعالی نیاز نیست"
                badgeRuntimePerms.text = "بدون نیاز"
                badgeRuntimePerms.setTextColor(Color.parseColor("#64748B"))
            }
            missing.isEmpty() -> {
                val activeList = required.joinToString("، ") { permissionDisplayName(it) }
                tvPermRuntimeStatus.text = "تایید شده: $activeList"
                badgeRuntimePerms.text = "فعال"
                badgeRuntimePerms.setTextColor(Color.parseColor("#0F766E"))
            }
            else -> {
                val missingList = missing.joinToString("، ") { permissionDisplayName(it) }
                tvPermRuntimeStatus.text = "نیاز به تایید: $missingList"
                badgeRuntimePerms.text = "درخواست مجوز"
                badgeRuntimePerms.setTextColor(Color.parseColor("#DC2626"))
            }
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
            tvPermOverlayStatus.text = "برای باز شدن فوری پنجره هشدار لمس کنید"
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

        val soundName = prefs.getString(AppPrefs.KEY_SOUND_NAME, null)
        val soundUri = prefs.getString(AppPrefs.KEY_SOUND_URI, null)
        tvSoundPath.text = when {
            !soundName.isNullOrBlank() -> "صدای انتخابی: $soundName"
            !soundUri.isNullOrBlank() -> "فایل صوتی سفارشی انتخاب شده"
            else -> "صدای پیش‌فرض آلارم سیستم"
        }

        tvEventLog.text = CallLogStore.readAll(this)
    }

    private fun buildActiveSummary(): String {
        val parts = mutableListOf<String>()
        if (AppPrefs.isCallEnabled(this)) parts.add("تماس")
        if (AppPrefs.isSmsEnabled(this)) parts.add("پیامک")
        val simText = when (AppPrefs.getSimFilter(this)) {
            AppPrefs.SIM_1_ONLY -> "سیم ۱"
            AppPrefs.SIM_2_ONLY -> "سیم ۲"
            else -> "هر دو سیم"
        }
        return if (parts.isEmpty()) {
            "هیچ فیلتری فعال نیست ($simText)"
        } else {
            "پایش \${parts.joinToString(" و ")} روی $simText"
        }
    }
}
`;

  const manifestXml = `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android">

    <uses-feature
        android:name="android.hardware.telephony"
        android:required="false" />

    <!-- دسترسی‌های تماس، مخاطبین و پیامک (مطابق تنظیمات کاربر در برنامه درخواست می‌شوند) -->
    <uses-permission android:name="android.permission.READ_PHONE_STATE" />
    <uses-permission android:name="android.permission.READ_CALL_LOG" />
    <uses-permission android:name="android.permission.READ_CONTACTS" />
    <uses-permission android:name="android.permission.RECEIVE_SMS" />

    <!-- کنترل DND، بیدارسازی صفحه، ویبره و سرویس پس‌زمینه -->
    <uses-permission android:name="android.permission.WAKE_LOCK" />
    <uses-permission android:name="android.permission.VIBRATE" />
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

        <activity
            android:name=".IncomingAlertActivity"
            android:excludeFromRecents="true"
            android:exported="false"
            android:launchMode="singleTop"
            android:showForAllUsers="true"
            android:showWhenLocked="true"
            android:turnScreenOn="true" />

        <receiver
            android:name=".CallReceiver"
            android:enabled="true"
            android:exported="true">
            <intent-filter android:priority="999">
                <action android:name="android.intent.action.PHONE_STATE" />
            </intent-filter>
        </receiver>

        <receiver
            android:name=".SmsReceiver"
            android:enabled="true"
            android:exported="true"
            android:permission="android.permission.BROADCAST_SMS">
            <intent-filter android:priority="999">
                <action android:name="android.provider.Telephony.SMS_RECEIVED" />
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

        <service
            android:name=".CallAlertService"
            android:enabled="true"
            android:exported="false"
            android:foregroundServiceType="mediaPlayback" />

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
                    android:text="مدیریت هوشمند تماس و پیامک در زمان خواب"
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

        <!-- Card 1: Master Control, SIM & DND Scope -->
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
                            android:text="سرویس خاموش است"
                            android:textColor="#0F172A"
                            android:textSize="15sp"
                            android:textStyle="bold" />

                        <TextView
                            android:id="@+id/tvServiceSub"
                            android:layout_width="wrap_content"
                            android:layout_height="wrap_content"
                            android:layout_marginTop="2dp"
                            android:text="در طول روز در پس‌زمینه اجرا نمی‌شود"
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
                            android:text="با روشن/خاموش کردن DND Plus، حالت مزاحم‌نشوید گوشی هم تغییر کند"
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

                <TextView
                    android:layout_width="wrap_content"
                    android:layout_height="wrap_content"
                    android:text="پایش روی کدام سیم‌کارت؟"
                    android:textColor="#0F172A"
                    android:textSize="13sp"
                    android:textStyle="bold" />

                <com.google.android.material.button.MaterialButtonToggleGroup
                    android:id="@+id/toggleSimFilter"
                    android:layout_width="match_parent"
                    android:layout_height="wrap_content"
                    android:layout_marginTop="8dp"
                    app:selectionRequired="true"
                    app:singleSelection="true">

                    <com.google.android.material.button.MaterialButton
                        android:id="@+id/btnSimAll"
                        style="@style/Widget.Material3.Button.OutlinedButton"
                        android:layout_width="0dp"
                        android:layout_height="wrap_content"
                        android:layout_weight="1"
                        android:paddingHorizontal="6dp"
                        android:text="هر دو سیم‌کارت"
                        android:textSize="12sp" />

                    <com.google.android.material.button.MaterialButton
                        android:id="@+id/btnSim1"
                        style="@style/Widget.Material3.Button.OutlinedButton"
                        android:layout_width="0dp"
                        android:layout_height="wrap_content"
                        android:layout_weight="1"
                        android:paddingHorizontal="6dp"
                        android:text="فقط سیم ۱"
                        android:textSize="12sp" />

                    <com.google.android.material.button.MaterialButton
                        android:id="@+id/btnSim2"
                        style="@style/Widget.Material3.Button.OutlinedButton"
                        android:layout_width="0dp"
                        android:layout_height="wrap_content"
                        android:layout_weight="1"
                        android:paddingHorizontal="6dp"
                        android:text="فقط سیم ۲"
                        android:textSize="12sp" />
                </com.google.android.material.button.MaterialButtonToggleGroup>

                <TextView
                    android:layout_width="wrap_content"
                    android:layout_height="wrap_content"
                    android:layout_marginTop="12dp"
                    android:text="شرط فعال شدن قوانین هشدار"
                    android:textColor="#0F172A"
                    android:textSize="13sp"
                    android:textStyle="bold" />

                <com.google.android.material.button.MaterialButtonToggleGroup
                    android:id="@+id/toggleDndScope"
                    android:layout_width="match_parent"
                    android:layout_height="wrap_content"
                    android:layout_marginTop="8dp"
                    app:selectionRequired="true"
                    app:singleSelection="true">

                    <com.google.android.material.button.MaterialButton
                        android:id="@+id/btnDndAny"
                        style="@style/Widget.Material3.Button.OutlinedButton"
                        android:layout_width="0dp"
                        android:layout_height="wrap_content"
                        android:layout_weight="1"
                        android:paddingHorizontal="6dp"
                        android:text="در حالت DND"
                        android:textSize="11sp" />

                    <com.google.android.material.button.MaterialButton
                        android:id="@+id/btnDndPriority"
                        style="@style/Widget.Material3.Button.OutlinedButton"
                        android:layout_width="0dp"
                        android:layout_height="wrap_content"
                        android:layout_weight="1"
                        android:paddingHorizontal="6dp"
                        android:text="به‌جز سکوت کامل"
                        android:textSize="11sp" />

                    <com.google.android.material.button.MaterialButton
                        android:id="@+id/btnDndAlways"
                        style="@style/Widget.Material3.Button.OutlinedButton"
                        android:layout_width="0dp"
                        android:layout_height="wrap_content"
                        android:layout_weight="1"
                        android:paddingHorizontal="6dp"
                        android:text="همیشه (بی‌شرط)"
                        android:textSize="11sp" />
                </com.google.android.material.button.MaterialButtonToggleGroup>

                <TextView
                    android:id="@+id/tvDndScopeDesc"
                    android:layout_width="match_parent"
                    android:layout_height="wrap_content"
                    android:layout_marginTop="4dp"
                    android:text="فقط وقتی DND گوشی روشن است هشدار پخش می‌شود"
                    android:textColor="#64748B"
                    android:textSize="11sp" />

                <Button
                    android:id="@+id/btnAddQuickTile"
                    style="@style/Widget.Material3.Button.TonalButton"
                    android:layout_width="match_parent"
                    android:layout_height="wrap_content"
                    android:layout_marginTop="12dp"
                    android:text="افزودن دکمه DND Plus به منوی کشویی بالای گوشی"
                    android:textSize="13sp" />
            </LinearLayout>
        </com.google.android.material.card.MaterialCardView>

        <!-- Card 2: Call Filtering Rules -->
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

                    <LinearLayout
                        android:layout_width="0dp"
                        android:layout_height="wrap_content"
                        android:layout_weight="1"
                        android:orientation="vertical">

                        <TextView
                            android:layout_width="wrap_content"
                            android:layout_height="wrap_content"
                            android:text="فیلتر و هشدار تماس‌ها"
                            android:textColor="#0F172A"
                            android:textSize="15sp"
                            android:textStyle="bold" />

                        <TextView
                            android:layout_width="wrap_content"
                            android:layout_height="wrap_content"
                            android:layout_marginTop="2dp"
                            android:text="انتخاب دقیق گروه‌هایی که باید زنگ و آلارم بخورند"
                            android:textColor="#64748B"
                            android:textSize="11sp" />
                    </LinearLayout>

                    <com.google.android.material.switchmaterial.SwitchMaterial
                        android:id="@+id/switchCallEnabled"
                        android:layout_width="wrap_content"
                        android:layout_height="wrap_content" />
                </LinearLayout>

                <LinearLayout
                    android:id="@+id/layoutCallOptions"
                    android:layout_width="match_parent"
                    android:layout_height="wrap_content"
                    android:layout_marginTop="10dp"
                    android:orientation="vertical">

                    <View
                        android:layout_width="match_parent"
                        android:layout_height="1dp"
                        android:layout_marginBottom="8dp"
                        android:background="#F1F5F9" />

                    <LinearLayout
                        android:layout_width="match_parent"
                        android:layout_height="wrap_content"
                        android:gravity="center_vertical"
                        android:orientation="horizontal"
                        android:paddingVertical="4dp">

                        <LinearLayout
                            android:layout_width="0dp"
                            android:layout_height="wrap_content"
                            android:layout_weight="1"
                            android:orientation="vertical">

                            <TextView
                                android:layout_width="wrap_content"
                                android:layout_height="wrap_content"
                                android:text="شماره‌های Private / مخفی"
                                android:textColor="#0F172A"
                                android:textSize="13sp" />

                            <TextView
                                android:layout_width="wrap_content"
                                android:layout_height="wrap_content"
                                android:text="تماس‌های بدون شماره (Unknown / Hidden)"
                                android:textColor="#64748B"
                                android:textSize="11sp" />
                        </LinearLayout>

                        <com.google.android.material.switchmaterial.SwitchMaterial
                            android:id="@+id/switchCallPrivate"
                            android:layout_width="wrap_content"
                            android:layout_height="wrap_content" />
                    </LinearLayout>

                    <LinearLayout
                        android:layout_width="match_parent"
                        android:layout_height="wrap_content"
                        android:gravity="center_vertical"
                        android:orientation="horizontal"
                        android:paddingVertical="4dp">

                        <LinearLayout
                            android:layout_width="0dp"
                            android:layout_height="wrap_content"
                            android:layout_weight="1"
                            android:orientation="vertical">

                            <TextView
                                android:layout_width="wrap_content"
                                android:layout_height="wrap_content"
                                android:text="موبایل‌های ناشناس"
                                android:textColor="#0F172A"
                                android:textSize="13sp" />

                            <TextView
                                android:layout_width="wrap_content"
                                android:layout_height="wrap_content"
                                android:text="شماره‌های همراه ذخیره‌نشده (09...)"
                                android:textColor="#64748B"
                                android:textSize="11sp" />
                        </LinearLayout>

                        <com.google.android.material.switchmaterial.SwitchMaterial
                            android:id="@+id/switchCallUnknownMobile"
                            android:layout_width="wrap_content"
                            android:layout_height="wrap_content" />
                    </LinearLayout>

                    <LinearLayout
                        android:layout_width="match_parent"
                        android:layout_height="wrap_content"
                        android:gravity="center_vertical"
                        android:orientation="horizontal"
                        android:paddingVertical="4dp">

                        <LinearLayout
                            android:layout_width="0dp"
                            android:layout_height="wrap_content"
                            android:layout_weight="1"
                            android:orientation="vertical">

                            <TextView
                                android:layout_width="wrap_content"
                                android:layout_height="wrap_content"
                                android:text="تلفن‌های ثابت ناشناس"
                                android:textColor="#0F172A"
                                android:textSize="13sp" />

                            <TextView
                                android:layout_width="wrap_content"
                                android:layout_height="wrap_content"
                                android:text="شماره‌های ثابت شهری یا بین‌شهری ذخیره‌نشده"
                                android:textColor="#64748B"
                                android:textSize="11sp" />
                        </LinearLayout>

                        <com.google.android.material.switchmaterial.SwitchMaterial
                            android:id="@+id/switchCallUnknownLandline"
                            android:layout_width="wrap_content"
                            android:layout_height="wrap_content" />
                    </LinearLayout>

                    <LinearLayout
                        android:layout_width="match_parent"
                        android:layout_height="wrap_content"
                        android:gravity="center_vertical"
                        android:orientation="horizontal"
                        android:paddingVertical="4dp">

                        <LinearLayout
                            android:layout_width="0dp"
                            android:layout_height="wrap_content"
                            android:layout_weight="1"
                            android:orientation="vertical">

                            <TextView
                                android:layout_width="wrap_content"
                                android:layout_height="wrap_content"
                                android:text="شماره‌های خدماتی / بین‌الملل"
                                android:textColor="#0F172A"
                                android:textSize="13sp" />

                            <TextView
                                android:layout_width="wrap_content"
                                android:layout_height="wrap_content"
                                android:text="کدهای کوتاه، خارج از کشور و سرشماره‌های خاص"
                                android:textColor="#64748B"
                                android:textSize="11sp" />
                        </LinearLayout>

                        <com.google.android.material.switchmaterial.SwitchMaterial
                            android:id="@+id/switchCallUnknownService"
                            android:layout_width="wrap_content"
                            android:layout_height="wrap_content" />
                    </LinearLayout>

                    <LinearLayout
                        android:layout_width="match_parent"
                        android:layout_height="wrap_content"
                        android:gravity="center_vertical"
                        android:orientation="horizontal"
                        android:paddingVertical="4dp">

                        <LinearLayout
                            android:layout_width="0dp"
                            android:layout_height="wrap_content"
                            android:layout_weight="1"
                            android:orientation="vertical">

                            <TextView
                                android:layout_width="wrap_content"
                                android:layout_height="wrap_content"
                                android:text="مخاطبین برگزیده (Starred)"
                                android:textColor="#0F172A"
                                android:textSize="13sp" />

                            <TextView
                                android:layout_width="wrap_content"
                                android:layout_height="wrap_content"
                                android:text="فقط مخاطبینی که ستاره‌دار کرده‌اید"
                                android:textColor="#64748B"
                                android:textSize="11sp" />
                        </LinearLayout>

                        <com.google.android.material.switchmaterial.SwitchMaterial
                            android:id="@+id/switchCallStarred"
                            android:layout_width="wrap_content"
                            android:layout_height="wrap_content" />
                    </LinearLayout>

                    <LinearLayout
                        android:layout_width="match_parent"
                        android:layout_height="wrap_content"
                        android:gravity="center_vertical"
                        android:orientation="horizontal"
                        android:paddingVertical="4dp">

                        <LinearLayout
                            android:layout_width="0dp"
                            android:layout_height="wrap_content"
                            android:layout_weight="1"
                            android:orientation="vertical">

                            <TextView
                                android:layout_width="wrap_content"
                                android:layout_height="wrap_content"
                                android:text="همه مخاطبین ذخیره‌شده"
                                android:textColor="#0F172A"
                                android:textSize="13sp" />

                            <TextView
                                android:layout_width="wrap_content"
                                android:layout_height="wrap_content"
                                android:text="برای بی‌صدا ماندن مخاطبین عادی، خاموش بگذارید"
                                android:textColor="#64748B"
                                android:textSize="11sp" />
                        </LinearLayout>

                        <com.google.android.material.switchmaterial.SwitchMaterial
                            android:id="@+id/switchCallSaved"
                            android:layout_width="wrap_content"
                            android:layout_height="wrap_content" />
                    </LinearLayout>
                </LinearLayout>
            </LinearLayout>
        </com.google.android.material.card.MaterialCardView>

        <!-- Card 3: SMS Filtering & Notification Rules -->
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

                    <LinearLayout
                        android:layout_width="0dp"
                        android:layout_height="wrap_content"
                        android:layout_weight="1"
                        android:orientation="vertical">

                        <TextView
                            android:layout_width="wrap_content"
                            android:layout_height="wrap_content"
                            android:text="مدیریت پیامک‌ها (SMS)"
                            android:textColor="#0F172A"
                            android:textSize="15sp"
                            android:textStyle="bold" />

                        <TextView
                            android:layout_width="wrap_content"
                            android:layout_height="wrap_content"
                            android:layout_marginTop="2dp"
                            android:text="اعلان پیامک گروه‌های منتخب در زمان DND (با مجوز جداگانه)"
                            android:textColor="#64748B"
                            android:textSize="11sp" />
                    </LinearLayout>

                    <com.google.android.material.switchmaterial.SwitchMaterial
                        android:id="@+id/switchSmsEnabled"
                        android:layout_width="wrap_content"
                        android:layout_height="wrap_content" />
                </LinearLayout>

                <LinearLayout
                    android:id="@+id/layoutSmsOptions"
                    android:layout_width="match_parent"
                    android:layout_height="wrap_content"
                    android:layout_marginTop="10dp"
                    android:orientation="vertical">

                    <View
                        android:layout_width="match_parent"
                        android:layout_height="1dp"
                        android:layout_marginBottom="10dp"
                        android:background="#F1F5F9" />

                    <TextView
                        android:layout_width="wrap_content"
                        android:layout_height="wrap_content"
                        android:text="نحوه اطلاع‌رسانی پیامک مجاز"
                        android:textColor="#0F172A"
                        android:textSize="13sp"
                        android:textStyle="bold" />

                    <com.google.android.material.button.MaterialButtonToggleGroup
                        android:id="@+id/toggleSmsMode"
                        android:layout_width="match_parent"
                        android:layout_height="wrap_content"
                        android:layout_marginTop="8dp"
                        app:selectionRequired="true"
                        app:singleSelection="true">

                        <com.google.android.material.button.MaterialButton
                            android:id="@+id/btnSmsChime"
                            style="@style/Widget.Material3.Button.OutlinedButton"
                            android:layout_width="0dp"
                            android:layout_height="wrap_content"
                            android:layout_weight="1"
                            android:paddingHorizontal="6dp"
                            android:text="اعلان + تک‌زنگ"
                            android:textSize="12sp" />

                        <com.google.android.material.button.MaterialButton
                            android:id="@+id/btnSmsAlarm"
                            style="@style/Widget.Material3.Button.OutlinedButton"
                            android:layout_width="0dp"
                            android:layout_height="wrap_content"
                            android:layout_weight="1"
                            android:paddingHorizontal="6dp"
                            android:text="آلارم بیدارکننده"
                            android:textSize="12sp" />
                    </com.google.android.material.button.MaterialButtonToggleGroup>

                    <View
                        android:layout_width="match_parent"
                        android:layout_height="1dp"
                        android:layout_marginVertical="10dp"
                        android:background="#F1F5F9" />

                    <TextView
                        android:layout_width="wrap_content"
                        android:layout_height="wrap_content"
                        android:layout_marginBottom="4dp"
                        android:text="پیامک از چه گروه‌هایی اعلان داده شود؟"
                        android:textColor="#334155"
                        android:textSize="12sp"
                        android:textStyle="bold" />

                    <LinearLayout
                        android:layout_width="match_parent"
                        android:layout_height="wrap_content"
                        android:gravity="center_vertical"
                        android:orientation="horizontal"
                        android:paddingVertical="3dp">

                        <TextView
                            android:layout_width="0dp"
                            android:layout_height="wrap_content"
                            android:layout_weight="1"
                            android:text="مخاطبین برگزیده (Starred)"
                            android:textColor="#0F172A"
                            android:textSize="13sp" />

                        <com.google.android.material.switchmaterial.SwitchMaterial
                            android:id="@+id/switchSmsStarred"
                            android:layout_width="wrap_content"
                            android:layout_height="wrap_content" />
                    </LinearLayout>

                    <LinearLayout
                        android:layout_width="match_parent"
                        android:layout_height="wrap_content"
                        android:gravity="center_vertical"
                        android:orientation="horizontal"
                        android:paddingVertical="3dp">

                        <TextView
                            android:layout_width="0dp"
                            android:layout_height="wrap_content"
                            android:layout_weight="1"
                            android:text="مخاطبین ذخیره‌شده"
                            android:textColor="#0F172A"
                            android:textSize="13sp" />

                        <com.google.android.material.switchmaterial.SwitchMaterial
                            android:id="@+id/switchSmsSaved"
                            android:layout_width="wrap_content"
                            android:layout_height="wrap_content" />
                    </LinearLayout>

                    <LinearLayout
                        android:layout_width="match_parent"
                        android:layout_height="wrap_content"
                        android:gravity="center_vertical"
                        android:orientation="horizontal"
                        android:paddingVertical="3dp">

                        <TextView
                            android:layout_width="0dp"
                            android:layout_height="wrap_content"
                            android:layout_weight="1"
                            android:text="موبایل‌های ناشناس (شخصی)"
                            android:textColor="#0F172A"
                            android:textSize="13sp" />

                        <com.google.android.material.switchmaterial.SwitchMaterial
                            android:id="@+id/switchSmsUnknownMobile"
                            android:layout_width="wrap_content"
                            android:layout_height="wrap_content" />
                    </LinearLayout>

                    <LinearLayout
                        android:layout_width="match_parent"
                        android:layout_height="wrap_content"
                        android:gravity="center_vertical"
                        android:orientation="horizontal"
                        android:paddingVertical="3dp">

                        <TextView
                            android:layout_width="0dp"
                            android:layout_height="wrap_content"
                            android:layout_weight="1"
                            android:text="تلفن‌های ثابت ناشناس"
                            android:textColor="#0F172A"
                            android:textSize="13sp" />

                        <com.google.android.material.switchmaterial.SwitchMaterial
                            android:id="@+id/switchSmsUnknownLandline"
                            android:layout_width="wrap_content"
                            android:layout_height="wrap_content" />
                    </LinearLayout>

                    <LinearLayout
                        android:layout_width="match_parent"
                        android:layout_height="wrap_content"
                        android:gravity="center_vertical"
                        android:orientation="horizontal"
                        android:paddingVertical="3dp">

                        <LinearLayout
                            android:layout_width="0dp"
                            android:layout_height="wrap_content"
                            android:layout_weight="1"
                            android:orientation="vertical">

                            <TextView
                                android:layout_width="wrap_content"
                                android:layout_height="wrap_content"
                                android:text="سرشماره‌های خدماتی / تبلیغاتی / بانکی"
                                android:textColor="#0F172A"
                                android:textSize="13sp" />

                            <TextView
                                android:layout_width="wrap_content"
                                android:layout_height="wrap_content"
                                android:text="مثل ۳۰۰۰، ۵۰۰۰، بانک‌ها و پیامک‌های نام‌دار"
                                android:textColor="#64748B"
                                android:textSize="11sp" />
                        </LinearLayout>

                        <com.google.android.material.switchmaterial.SwitchMaterial
                            android:id="@+id/switchSmsUnknownService"
                            android:layout_width="wrap_content"
                            android:layout_height="wrap_content" />
                    </LinearLayout>
                </LinearLayout>
            </LinearLayout>
        </com.google.android.material.card.MaterialCardView>

        <!-- Card 4: Alarm Sound, Volume & Alert Behavior -->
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
                    android:text="صدا، ولوم و رفتار هشدار"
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
                    android:layout_marginTop="10dp"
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
                            android:text="تنظیم خودکار بلندی صدای زنگ"
                            android:textColor="#0F172A"
                            android:textSize="14sp" />

                        <TextView
                            android:layout_width="wrap_content"
                            android:layout_height="wrap_content"
                            android:layout_marginTop="2dp"
                            android:text="تغییر صدا در زمان خواب و بازگشت پس از خاموشی"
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
                    android:layout_marginTop="10dp"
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
                            android:text="بلندی صدا در حالت خواب:"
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

                    <TextView
                        android:layout_width="0dp"
                        android:layout_height="wrap_content"
                        android:layout_weight="1"
                        android:text="مدت زمان پخش حداکثری آلارم:"
                        android:textColor="#0F172A"
                        android:textSize="13sp" />

                    <TextView
                        android:id="@+id/tvAlarmDurationValue"
                        android:layout_width="wrap_content"
                        android:layout_height="wrap_content"
                        android:text="۴۵ ثانیه"
                        android:textColor="#0F766E"
                        android:textSize="13sp"
                        android:textStyle="bold" />
                </LinearLayout>

                <SeekBar
                    android:id="@+id/seekAlarmDuration"
                    android:layout_width="match_parent"
                    android:layout_height="wrap_content"
                    android:layout_marginTop="4dp"
                    android:max="22"
                    android:progress="7" />

                <LinearLayout
                    android:layout_width="match_parent"
                    android:layout_height="wrap_content"
                    android:layout_marginTop="8dp"
                    android:gravity="center_vertical"
                    android:orientation="horizontal"
                    android:paddingVertical="2dp">

                    <TextView
                        android:layout_width="0dp"
                        android:layout_height="wrap_content"
                        android:layout_weight="1"
                        android:text="روشن کردن صفحه هنگام هشدار"
                        android:textColor="#0F172A"
                        android:textSize="13sp" />

                    <com.google.android.material.switchmaterial.SwitchMaterial
                        android:id="@+id/switchWakeScreen"
                        android:layout_width="wrap_content"
                        android:layout_height="wrap_content" />
                </LinearLayout>

                <LinearLayout
                    android:layout_width="match_parent"
                    android:layout_height="wrap_content"
                    android:gravity="center_vertical"
                    android:orientation="horizontal"
                    android:paddingVertical="2dp">

                    <TextView
                        android:layout_width="0dp"
                        android:layout_height="wrap_content"
                        android:layout_weight="1"
                        android:text="لرزش (ویبره) هنگام هشدار"
                        android:textColor="#0F172A"
                        android:textSize="13sp" />

                    <com.google.android.material.switchmaterial.SwitchMaterial
                        android:id="@+id/switchVibrate"
                        android:layout_width="wrap_content"
                        android:layout_height="wrap_content" />
                </LinearLayout>

                <LinearLayout
                    android:layout_width="match_parent"
                    android:layout_height="wrap_content"
                    android:gravity="center_vertical"
                    android:orientation="horizontal"
                    android:paddingVertical="2dp">

                    <TextView
                        android:layout_width="0dp"
                        android:layout_height="wrap_content"
                        android:layout_weight="1"
                        android:text="قطع سریع آلارم با دکمه پاور یا ولوم"
                        android:textColor="#0F172A"
                        android:textSize="13sp" />

                    <com.google.android.material.switchmaterial.SwitchMaterial
                        android:id="@+id/switchHardwareDismiss"
                        android:layout_width="wrap_content"
                        android:layout_height="wrap_content" />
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
                        android:text="تست آلارم و صفحه"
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

        <!-- Card 5: Smart Permissions & System Optimization -->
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
                    android:text="دسترسی‌های هوشمند و سیستم"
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
                            android:id="@+id/tvPermRuntimeTitle"
                            android:layout_width="wrap_content"
                            android:layout_height="wrap_content"
                            android:text="دسترسی‌های مورد نیاز بر اساس تنظیمات"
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
                            android:text="برای باز شدن فوری صفحه هشدار در حالت قفل"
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
                            android:text="برای بیدار کردن صفحه قفل در اندروید ۱۴+"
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
                    android:id="@+id/rowDeviceSettings"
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
                            android:text="تنظیمات پس‌زمینه و باتری دستگاه"
                            android:textColor="#0F172A"
                            android:textSize="13sp" />

                        <TextView
                            android:layout_width="wrap_content"
                            android:layout_height="wrap_content"
                            android:layout_marginTop="2dp"
                            android:text="در شیائومی: Autostart و نمایش روی صفحه قفل را فعال کنید"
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

        <!-- Card 6: Event Log -->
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
                    android:text="هنوز رویدادی ثبت نشده است."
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
        android:id="@+id/tvAlertBadge"
        android:layout_width="wrap_content"
        android:layout_height="wrap_content"
        android:background="#1E293B"
        android:paddingHorizontal="14dp"
        android:paddingVertical="6dp"
        android:text="تماس ورودی در حالت خواب"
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
        android:textSize="26sp"
        android:textStyle="bold" />

    <TextView
        android:id="@+id/tvAlertCategory"
        android:layout_width="wrap_content"
        android:layout_height="wrap_content"
        android:layout_marginTop="10dp"
        android:gravity="center"
        android:text="مطابق قوانین هشدار شما"
        android:textColor="#38BDF8"
        android:textSize="13sp" />

    <TextView
        android:id="@+id/tvDismissHint"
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

  const rootBuildGradle = `plugins {
    id("com.android.application") version "8.5.2" apply false
    id("org.jetbrains.kotlin.android") version "1.9.24" apply false
}
`;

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

  const gradleProperties = `org.gradle.jvmargs=-Xmx2048m -Dfile.encoding=UTF-8
android.useAndroidX=true
kotlin.code.style=official
android.nonTransitiveRClass=true
`;

  const readmeMd = `# DND Plus — مدیریت هوشمند تماس و پیامک در حالت DND

اپلیکیشن رایگان و متن‌باز اندروید (اندروید ۸ به بالا) با تنظیمات کامل توسط کاربر:
- انتخاب سیم‌کارت (سیم ۱، سیم ۲ یا هر دو) و شرط DND
- تفکیک تماس‌ها (Private، موبایل ناشناس، ثابت ناشناس، خدماتی، مخاطبین برگزیده و همه مخاطبین)
- فیلتر پیامک‌ها (SMS) در زمان خواب با امکان اعلام پیامک با تک‌زنگ یا آلارم کامل
- درخواست دسترسی‌ها (Permissions) دقیقاً مطابق تنظیمات انتخابی شما
- تنظیم خودکار بلندی صدای زنگ، مدت آلارم و قطع با کلید پاور یا ولوم

## دانلود آخرین نسخه APK از گیت‌هاب
1. در صفحه ریپازیتوری وارد تب **Actions** شوید.
2. آخرین اجرای موفق (**Build Android APK**) را باز کنید.
3. از بخش **Artifacts** فایل \`DndPlus-debug-apk\` را دانلود و نصب کنید.

## فایل صوتی پیش‌فرض (اختیاری)
فایل صوتی خود (مثلاً \`${sanitizedSound}.mp3\`) را در مسیر \`app/src/main/res/raw/${sanitizedSound}.mp3\` قرار دهید یا از داخل برنامه زنگ سیستم یا MP3 را انتخاب کنید.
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
        'دریافت رویداد PHONE_STATE، فیلتر سیم‌کارت (۱، ۲ یا هر دو)، دسته‌بندی تماس‌گیرنده (Private، موبایل/ثابت ناشناس، برگزیده، مخاطب) و اجرای آلارم مطابق تنظیمات کاربر.',
      content: callReceiverKt,
    },
    {
      id: 'sms_receiver',
      path: `app/src/main/java/${pkgPath}/SmsReceiver.kt`,
      name: 'SmsReceiver.kt',
      language: 'kotlin',
      apiTag: 'BroadcastReceiver · SMS_RECEIVED',
      summaryFa:
        'پایش پیامک‌های ورودی در حالت خواب، بررسی فیلتر سیم‌کارت و دسته فرستنده (مخاطب برگزیده، مخاطب عادی، موبایل ناشناس، ثابت یا خدماتی) و نمایش اعلان یا آلارم.',
      content: smsReceiverKt,
    },
    {
      id: 'app_prefs',
      path: `app/src/main/java/${pkgPath}/AppPrefs.kt`,
      name: 'AppPrefs.kt',
      language: 'kotlin',
      apiTag: 'SharedPreferences · Dynamic Permissions',
      summaryFa:
        'نگهداری متمرکز همه تنظیمات قابل ویرایش کاربر و محاسبه هوشمند دسترسی‌های مورد نیاز بر اساس گزینه‌های فعال‌شده.',
      content: appPrefsKt,
    },
    {
      id: 'sim_utils',
      path: `app/src/main/java/${pkgPath}/SimUtils.kt`,
      name: 'SimUtils.kt',
      language: 'kotlin',
      apiTag: 'SubscriptionManager',
      summaryFa: 'تشخیص اسلات سیم‌کارت ۱ و ۲ برای تماس و پیامک و تطبیق با انتخاب کاربر.',
      content: simUtilsKt,
    },
    {
      id: 'contact_utils',
      path: `app/src/main/java/${pkgPath}/ContactUtils.kt`,
      name: 'ContactUtils.kt',
      language: 'kotlin',
      apiTag: 'ContactsContract.PhoneLookup',
      summaryFa:
        'طبقه‌بندی شماره به Private، مخاطب برگزیده (Starred)، مخاطب ذخیره‌شده، موبایل ناشناس، تلفن ثابت ناشناس یا سرشماره خدماتی/بین‌الملل.',
      content: contactUtilsKt,
    },
    {
      id: 'alert_service',
      path: `app/src/main/java/${pkgPath}/CallAlertService.kt`,
      name: 'CallAlertService.kt',
      language: 'kotlin',
      apiTag: 'MediaPlayer · Vibrator · PowerManager',
      summaryFa:
        'سرویس پس‌زمینه برای پخش آلارم تماس یا اعلان/تک‌زنگ پیامک با مدت قابل تنظیم، ویبره، روشن شدن صفحه و قطع با کلیدهای سخت‌افزاری.',
      content: callAlertServiceKt,
    },
    {
      id: 'incoming_alert_activity',
      path: `app/src/main/java/${pkgPath}/IncomingAlertActivity.kt`,
      name: 'IncomingAlertActivity.kt',
      language: 'kotlin',
      apiTag: 'LockScreen Wake UI',
      summaryFa: 'صفحه بیدارکننده روی صفحه قفل با نمایش نوع هشدار (تماس/پیامک) و دسته شماره.',
      content: incomingAlertActivityKt,
    },
    {
      id: 'call_tracker',
      path: `app/src/main/java/${pkgPath}/CallStateTracker.kt`,
      name: 'CallStateTracker.kt',
      language: 'kotlin',
      apiTag: 'Deduplication',
      summaryFa: 'جلوگیری از اجرای تکراری رویدادهای پشت‌سرهم تماس و پیامک.',
      content: callStateTrackerKt,
    },
    {
      id: 'dnd_utils',
      path: `app/src/main/java/${pkgPath}/DndUtils.kt`,
      name: 'DndUtils.kt',
      language: 'kotlin',
      apiTag: 'NotificationManager · AudioManager',
      summaryFa: 'بررسی شرط DND (همیشه، در حالت DND یا فقط Priority/Alarms) و تغییر خودکار بلندی صدای زنگ هنگام خواب و بیداری.',
      content: dndUtilsKt,
    },
    {
      id: 'call_log_store',
      path: `app/src/main/java/${pkgPath}/CallLogStore.kt`,
      name: 'CallLogStore.kt',
      language: 'kotlin',
      apiTag: 'Diagnostics Log',
      summaryFa: 'ثبت گزارش آخرین رویدادهای تماس و پیامک در صفحه اصلی.',
      content: callLogStoreKt,
    },
    {
      id: 'dnd_plus_tile',
      path: `app/src/main/java/${pkgPath}/DndPlusTileService.kt`,
      name: 'DndPlusTileService.kt',
      language: 'kotlin',
      apiTag: 'TileService · Quick Settings',
      summaryFa: 'کاشی منوی کشویی بالای گوشی برای روشن/خاموش کردن یک‌کلیکی حالت خواب و DND.',
      content: dndPlusTileServiceKt,
    },
    {
      id: 'boot_receiver',
      path: `app/src/main/java/${pkgPath}/BootReceiver.kt`,
      name: 'BootReceiver.kt',
      language: 'kotlin',
      apiTag: 'Auto Restart',
      summaryFa: 'بازیابی وضعیت سرویس پس از راه‌اندازی مجدد گوشی در صورت فعال بودن حالت خواب.',
      content: bootReceiverKt,
    },
    {
      id: 'main_activity',
      path: `app/src/main/java/${pkgPath}/MainActivity.kt`,
      name: 'MainActivity.kt',
      language: 'kotlin',
      apiTag: 'Material 3 · Settings UI · Runtime Permissions',
      summaryFa: 'کنترل تمام تنظیمات سیم‌کارت، تماس، پیامک، صدا، مدت آلارم و دریافت هوشمند پرمیشن‌ها بر اساس گزینه‌های کاربر.',
      content: mainActivityKt,
    },
    {
      id: 'manifest',
      path: 'app/src/main/AndroidManifest.xml',
      name: 'AndroidManifest.xml',
      language: 'xml',
      apiTag: 'Permissions · Receivers · Services',
      summaryFa: 'ثبت دسترسی‌های تماس، پیامک، مخاطبین، ویبره، دکمه Quick Settings و سرویس پس‌زمینه.',
      content: manifestXml,
    },
    {
      id: 'activity_main_xml',
      path: 'app/src/main/res/layout/activity_main.xml',
      name: 'activity_main.xml',
      language: 'xml',
      apiTag: 'UI Layout',
      summaryFa: 'لایه کامل تنظیمات Material 3 با کارت‌های تفکیک‌شده تماس، پیامک، صدا و دسترسی‌های پویا.',
      content: activityMainXml,
    },
    {
      id: 'activity_incoming_alert_xml',
      path: 'app/src/main/res/layout/activity_incoming_alert.xml',
      name: 'activity_incoming_alert.xml',
      language: 'xml',
      apiTag: 'Alert Layout',
      summaryFa: 'لایه تمام‌صفحه هشدار روی صفحه قفل.',
      content: activityIncomingAlertXml,
    },
    {
      id: 'strings_xml',
      path: 'app/src/main/res/values/strings.xml',
      name: 'strings.xml',
      language: 'xml',
      apiTag: 'Resources',
      summaryFa: 'نام و رشته‌های پایه برنامه.',
      content: stringsXml,
    },
    {
      id: 'app_build_gradle',
      path: 'app/build.gradle.kts',
      name: 'app/build.gradle.kts',
      language: 'gradle',
      apiTag: 'Gradle App',
      summaryFa: 'تنظیمات ماژول app با minSdk 26 و targetSdk 34.',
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
      summaryFa: 'ساخت خودکار فایل APK در GitHub Actions بدون نیاز به نصب Android Studio.',
      content: githubActionYml,
    },
    {
      id: 'readme',
      path: 'README.md',
      name: 'README.md',
      language: 'markdown',
      apiTag: 'Documentation',
      summaryFa: 'راهنمای امکانات، دانلود APK از Actions و تنظیمات دسترسی‌ها.',
      content: readmeMd,
    },
  ];
}
