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
import java.util.Calendar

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

    // Feature 1: Repeat caller bypass
    const val KEY_REPEAT_BYPASS_ENABLED = "repeat_bypass_enabled"
    const val KEY_REPEAT_WINDOW_MIN = "repeat_window_min"

    // Feature 2: Sleep timer & nightly schedule
    const val KEY_SLEEP_TIMER_END_MS = "sleep_timer_end_ms"
    const val KEY_SCHEDULE_ENABLED = "schedule_enabled"
    const val KEY_SCHEDULE_START_MIN = "schedule_start_min"
    const val KEY_SCHEDULE_END_MIN = "schedule_end_min"
    const val KEY_SCHEDULE_DAYS = "schedule_days"

    // Feature 3: Dark theme & language
    const val KEY_THEME_MODE = "theme_mode"
    const val KEY_APP_LANG = "app_lang"

    // Feature 4: Ascending fade-in & audio/behavior
    const val KEY_SOUND_URI = "custom_sound_uri"
    const val KEY_SOUND_NAME = "custom_sound_name"
    const val KEY_AUTO_RING_VOLUME = "auto_ring_volume"
    const val KEY_SLEEP_VOLUME_PERCENT = "sleep_volume_percent"
    const val KEY_AWAKE_VOLUME_PERCENT = "awake_volume_percent"
    const val KEY_FADE_IN_ENABLED = "fade_in_enabled"
    const val KEY_ALARM_DURATION_SEC = "alarm_duration_sec"
    const val KEY_WAKE_SCREEN = "wake_screen"
    const val KEY_ALERT_VIBRATE = "alert_vibrate"
    const val KEY_HARDWARE_KEY_DISMISS = "hardware_key_dismiss"

    // Feature 5: Profiles
    const val KEY_ACTIVE_PROFILE = "active_profile"

    // Feature 6: VIP whitelist & muted blocklist
    const val KEY_VIP_NUMBERS = "vip_numbers"
    const val KEY_MUTED_NUMBERS = "muted_numbers"

    // Feature 7: Allowed & blocked prefixes (e.g. 0942 advertising mobiles)
    const val KEY_ALLOWED_PREFIXES = "allowed_prefixes"
    const val KEY_BLOCKED_PREFIXES = "blocked_prefixes"
    const val KEY_PREFIX_DEFAULTS_SEEDED = "prefix_defaults_seeded"
    val DEFAULT_BLOCKED_PREFIXES = listOf("0942")

    // Enumerations
    const val SIM_ALL = "all"
    const val SIM_1_ONLY = "sim1"
    const val SIM_2_ONLY = "sim2"

    const val DND_SCOPE_NOT_ALLOW_ALL = "not_allow_all"
    const val DND_SCOPE_PRIORITY_ALARMS = "priority_and_alarms"
    const val DND_SCOPE_ALWAYS = "always"

    const val THEME_SYSTEM = "system"
    const val THEME_LIGHT = "light"
    const val THEME_DARK = "dark"

    const val LANG_FA = "fa"
    const val LANG_EN = "en"
    const val LANG_AUTO = "auto"

    const val PROFILE_NIGHT = "night"
    const val PROFILE_NAP = "nap"
    const val PROFILE_MEETING = "meeting"
    const val PROFILE_CUSTOM = "custom"

    const val DEFAULT_SLEEP_VOLUME = 40
    const val DEFAULT_AWAKE_VOLUME = 100
    const val DEFAULT_ALARM_DURATION_SEC = ${config.wakeDurationSeconds}
    const val DEFAULT_REPEAT_WINDOW_MIN = 5
    const val DEFAULT_SCHEDULE_START_MIN = 23 * 60 + 30
    const val DEFAULT_SCHEDULE_END_MIN = 7 * 60
    const val DEFAULT_SCHEDULE_DAYS = "1,2,3,4,5,6,7"

    fun prefs(context: Context): SharedPreferences =
        context.applicationContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)

    fun isEnabled(context: Context): Boolean =
        prefs(context).getBoolean(KEY_ENABLED, false)

    fun isSyncSystemDnd(context: Context): Boolean =
        prefs(context).getBoolean(KEY_SYNC_SYSTEM_DND, true)

    fun getDndScope(context: Context): String =
        prefs(context).getString(KEY_DND_SCOPE, DND_SCOPE_NOT_ALLOW_ALL) ?: DND_SCOPE_NOT_ALLOW_ALL

    fun getSimFilter(context: Context): String {
        val p = prefs(context)
        val stored = p.getString(KEY_SIM_FILTER, null)
        if (stored != null) return stored
        return if (p.getBoolean(LEGACY_KEY_SIM1_ONLY, false)) SIM_1_ONLY else SIM_ALL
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

    fun isRepeatBypassEnabled(context: Context): Boolean =
        prefs(context).getBoolean(KEY_REPEAT_BYPASS_ENABLED, true)

    fun getRepeatWindowMinutes(context: Context): Int =
        prefs(context).getInt(KEY_REPEAT_WINDOW_MIN, DEFAULT_REPEAT_WINDOW_MIN).coerceIn(1, 30)

    fun getSleepTimerEndMs(context: Context): Long =
        prefs(context).getLong(KEY_SLEEP_TIMER_END_MS, 0L)

    fun setSleepTimerEndMs(context: Context, endMs: Long) {
        prefs(context).edit().putLong(KEY_SLEEP_TIMER_END_MS, endMs).apply()
    }

    fun isScheduleEnabled(context: Context): Boolean =
        prefs(context).getBoolean(KEY_SCHEDULE_ENABLED, false)

    fun getScheduleStartMin(context: Context): Int =
        prefs(context).getInt(KEY_SCHEDULE_START_MIN, DEFAULT_SCHEDULE_START_MIN).coerceIn(0, 1439)

    fun getScheduleEndMin(context: Context): Int =
        prefs(context).getInt(KEY_SCHEDULE_END_MIN, DEFAULT_SCHEDULE_END_MIN).coerceIn(0, 1439)

    fun getScheduleDays(context: Context): Set<Int> {
        val raw = prefs(context).getString(KEY_SCHEDULE_DAYS, DEFAULT_SCHEDULE_DAYS)
            ?: DEFAULT_SCHEDULE_DAYS
        val parsed = raw.split(",")
            .mapNotNull { it.trim().toIntOrNull() }
            .filter { it in Calendar.SUNDAY..Calendar.SATURDAY }
            .toSet()
        return parsed.ifEmpty { setOf(1, 2, 3, 4, 5, 6, 7) }
    }

    fun setScheduleDays(context: Context, days: Set<Int>) {
        val sorted = days.filter { it in Calendar.SUNDAY..Calendar.SATURDAY }.sorted().joinToString(",")
        prefs(context).edit().putString(KEY_SCHEDULE_DAYS, sorted).apply()
    }

    fun getThemeMode(context: Context): String =
        prefs(context).getString(KEY_THEME_MODE, THEME_SYSTEM) ?: THEME_SYSTEM

    fun getAppLanguage(context: Context): String =
        prefs(context).getString(KEY_APP_LANG, LANG_FA) ?: LANG_FA

    fun isAutoRingVolume(context: Context): Boolean =
        prefs(context).getBoolean(KEY_AUTO_RING_VOLUME, true)

    fun getSleepVolumePercent(context: Context): Int =
        prefs(context).getInt(KEY_SLEEP_VOLUME_PERCENT, DEFAULT_SLEEP_VOLUME).coerceIn(10, 100)

    fun getAwakeVolumePercent(context: Context): Int =
        prefs(context).getInt(KEY_AWAKE_VOLUME_PERCENT, DEFAULT_AWAKE_VOLUME).coerceIn(10, 100)

    fun isFadeInEnabled(context: Context): Boolean =
        prefs(context).getBoolean(KEY_FADE_IN_ENABLED, true)

    fun getAlarmDurationSec(context: Context): Int =
        prefs(context).getInt(KEY_ALARM_DURATION_SEC, DEFAULT_ALARM_DURATION_SEC).coerceIn(10, 120)

    fun isWakeScreenEnabled(context: Context): Boolean =
        prefs(context).getBoolean(KEY_WAKE_SCREEN, true)

    fun isAlertVibrateEnabled(context: Context): Boolean =
        prefs(context).getBoolean(KEY_ALERT_VIBRATE, true)

    fun isHardwareKeyDismissEnabled(context: Context): Boolean =
        prefs(context).getBoolean(KEY_HARDWARE_KEY_DISMISS, true)

    fun getActiveProfile(context: Context): String =
        prefs(context).getString(KEY_ACTIVE_PROFILE, PROFILE_NIGHT) ?: PROFILE_NIGHT

    fun setProfileCustom(context: Context) {
        prefs(context).edit().putString(KEY_ACTIVE_PROFILE, PROFILE_CUSTOM).apply()
    }

    fun applyProfile(context: Context, profile: String) {
        val editor = prefs(context).edit().putString(KEY_ACTIVE_PROFILE, profile)
        when (profile) {
            PROFILE_NIGHT -> {
                editor
                    .putBoolean(KEY_SYNC_SYSTEM_DND, true)
                    .putString(KEY_DND_SCOPE, DND_SCOPE_NOT_ALLOW_ALL)
                    .putBoolean(KEY_CALL_ENABLED, true)
                    .putBoolean(KEY_CALL_PRIVATE, true)
                    .putBoolean(KEY_CALL_UNKNOWN_MOBILE, true)
                    .putBoolean(KEY_CALL_UNKNOWN_LANDLINE, true)
                    .putBoolean(KEY_CALL_UNKNOWN_SERVICE, true)
                    .putBoolean(KEY_CALL_STARRED_CONTACTS, false)
                    .putBoolean(KEY_CALL_SAVED_CONTACTS, false)
                    .putBoolean(KEY_REPEAT_BYPASS_ENABLED, true)
                    .putBoolean(KEY_AUTO_RING_VOLUME, true)
                    .putInt(KEY_SLEEP_VOLUME_PERCENT, 40)
                    .putInt(KEY_AWAKE_VOLUME_PERCENT, 100)
                    .putBoolean(KEY_FADE_IN_ENABLED, true)
                    .putInt(KEY_ALARM_DURATION_SEC, 45)
                    .putBoolean(KEY_WAKE_SCREEN, true)
                    .putBoolean(KEY_ALERT_VIBRATE, true)
            }

            PROFILE_NAP -> {
                editor
                    .putBoolean(KEY_SYNC_SYSTEM_DND, true)
                    .putString(KEY_DND_SCOPE, DND_SCOPE_NOT_ALLOW_ALL)
                    .putBoolean(KEY_CALL_ENABLED, true)
                    .putBoolean(KEY_CALL_PRIVATE, true)
                    .putBoolean(KEY_CALL_UNKNOWN_MOBILE, true)
                    .putBoolean(KEY_CALL_UNKNOWN_LANDLINE, false)
                    .putBoolean(KEY_CALL_UNKNOWN_SERVICE, false)
                    .putBoolean(KEY_CALL_STARRED_CONTACTS, true)
                    .putBoolean(KEY_CALL_SAVED_CONTACTS, false)
                    .putBoolean(KEY_REPEAT_BYPASS_ENABLED, true)
                    .putBoolean(KEY_AUTO_RING_VOLUME, true)
                    .putInt(KEY_SLEEP_VOLUME_PERCENT, 50)
                    .putInt(KEY_AWAKE_VOLUME_PERCENT, 100)
                    .putBoolean(KEY_FADE_IN_ENABLED, true)
                    .putInt(KEY_ALARM_DURATION_SEC, 30)
                    .putBoolean(KEY_WAKE_SCREEN, true)
                    .putBoolean(KEY_ALERT_VIBRATE, true)
            }

            PROFILE_MEETING -> {
                editor
                    .putBoolean(KEY_SYNC_SYSTEM_DND, true)
                    .putString(KEY_DND_SCOPE, DND_SCOPE_NOT_ALLOW_ALL)
                    .putBoolean(KEY_CALL_ENABLED, true)
                    .putBoolean(KEY_CALL_PRIVATE, false)
                    .putBoolean(KEY_CALL_UNKNOWN_MOBILE, false)
                    .putBoolean(KEY_CALL_UNKNOWN_LANDLINE, false)
                    .putBoolean(KEY_CALL_UNKNOWN_SERVICE, false)
                    .putBoolean(KEY_CALL_STARRED_CONTACTS, true)
                    .putBoolean(KEY_CALL_SAVED_CONTACTS, false)
                    .putBoolean(KEY_REPEAT_BYPASS_ENABLED, true)
                    .putBoolean(KEY_AUTO_RING_VOLUME, true)
                    .putInt(KEY_SLEEP_VOLUME_PERCENT, 15)
                    .putInt(KEY_AWAKE_VOLUME_PERCENT, 100)
                    .putBoolean(KEY_FADE_IN_ENABLED, false)
                    .putInt(KEY_ALARM_DURATION_SEC, 20)
                    .putBoolean(KEY_WAKE_SCREEN, true)
                    .putBoolean(KEY_ALERT_VIBRATE, true)
            }
        }
        editor.apply()
    }

    fun getVipNumbers(context: Context): List<String> =
        readNumberList(prefs(context).getString(KEY_VIP_NUMBERS, ""))

    fun setVipNumbers(context: Context, list: List<String>) {
        prefs(context).edit().putString(KEY_VIP_NUMBERS, list.distinct().joinToString("\\n")).apply()
    }

    fun getMutedNumbers(context: Context): List<String> =
        readNumberList(prefs(context).getString(KEY_MUTED_NUMBERS, ""))

    fun setMutedNumbers(context: Context, list: List<String>) {
        prefs(context).edit().putString(KEY_MUTED_NUMBERS, list.distinct().joinToString("\\n")).apply()
    }

    fun getAllowedPrefixes(context: Context): List<String> =
        readNumberList(prefs(context).getString(KEY_ALLOWED_PREFIXES, ""))

    fun setAllowedPrefixes(context: Context, list: List<String>) {
        prefs(context).edit().putString(KEY_ALLOWED_PREFIXES, list.distinct().joinToString("\\n")).apply()
    }

    fun getBlockedPrefixes(context: Context): List<String> {
        val p = prefs(context)
        if (!p.getBoolean(KEY_PREFIX_DEFAULTS_SEEDED, false)) {
            val existing = readNumberList(p.getString(KEY_BLOCKED_PREFIXES, ""))
            val seeded = if (existing.isEmpty()) DEFAULT_BLOCKED_PREFIXES else existing
            p.edit()
                .putString(KEY_BLOCKED_PREFIXES, seeded.joinToString("\\n"))
                .putBoolean(KEY_PREFIX_DEFAULTS_SEEDED, true)
                .apply()
            return seeded
        }
        return readNumberList(p.getString(KEY_BLOCKED_PREFIXES, ""))
    }

    fun setBlockedPrefixes(context: Context, list: List<String>) {
        prefs(context).edit()
            .putString(KEY_BLOCKED_PREFIXES, list.distinct().joinToString("\\n"))
            .putBoolean(KEY_PREFIX_DEFAULTS_SEEDED, true)
            .apply()
    }

    private fun readNumberList(raw: String?): List<String> =
        raw.orEmpty()
            .split("\\n", ",")
            .map { it.trim() }
            .filter { it.isNotBlank() }

    fun isContactsPermissionNeeded(context: Context): Boolean {
        val p = prefs(context)
        if (!p.getBoolean(KEY_CALL_ENABLED, true)) return false
        val priv = p.getBoolean(KEY_CALL_PRIVATE, true)
        val mob = p.getBoolean(KEY_CALL_UNKNOWN_MOBILE, true)
        val land = p.getBoolean(KEY_CALL_UNKNOWN_LANDLINE, true)
        val srv = p.getBoolean(KEY_CALL_UNKNOWN_SERVICE, true)
        val starred = p.getBoolean(KEY_CALL_STARRED_CONTACTS, false)
        val saved = p.getBoolean(KEY_CALL_SAVED_CONTACTS, false)
        return !(priv && mob && land && srv && starred && saved) &&
            (priv || mob || land || srv || starred || saved)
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

  const contactUtilsKt = `package ${config.packageName}

import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import android.net.Uri
import android.provider.ContactsContract
import androidx.core.content.ContextCompat

enum class CallerCategory(val labelFa: String, val labelEn: String) {
    PRIVATE("شماره Private / مخفی", "Private / Hidden Number"),
    STARRED_CONTACT("مخاطب برگزیده", "Starred Contact"),
    SAVED_CONTACT("مخاطب ذخیره‌شده", "Saved Contact"),
    UNKNOWN_MOBILE("موبایل ناشناس", "Unknown Mobile"),
    UNKNOWN_LANDLINE("تلفن ثابت ناشناس", "Unknown Landline"),
    UNKNOWN_SERVICE("خدماتی / بین‌الملل", "Service / International");

    fun label(context: Context): String =
        if (AppPrefs.getAppLanguage(context) == AppPrefs.LANG_EN) labelEn else labelFa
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

    fun normalizePhoneForMatch(rawNumber: String?): String {
        if (rawNumber.isNullOrBlank()) return ""
        val ascii = normalizePersianDigits(rawNumber.trim())
        val digits = ascii.filter { it.isDigit() }
        if (digits.isEmpty()) return ascii.lowercase()
        return when {
            digits.startsWith("0098") && digits.length >= 12 -> "0" + digits.substring(4)
            digits.startsWith("98") && digits.length >= 11 -> "0" + digits.substring(2)
            digits.startsWith("9") && digits.length == 10 && !digits.startsWith("909") -> "0$digits"
            else -> digits
        }
    }

    fun matchesNumberList(rawNumber: String?, entries: List<String>): Boolean {
        if (entries.isEmpty() || isPrivateOrUnknownNumber(rawNumber)) return false
        val normalizedCaller = normalizePhoneForMatch(rawNumber)
        if (normalizedCaller.isBlank()) return false

        return entries.any { entry ->
            val normEntry = normalizePhoneForMatch(entry)
            if (normEntry.length < 3) return@any false
            normalizedCaller == normEntry ||
                normalizedCaller.startsWith(normEntry) ||
                (normalizedCaller.length >= 10 && normEntry.length >= 10 &&
                    normalizedCaller.takeLast(10) == normEntry.takeLast(10))
        }
    }

    fun normalizeCallerForPrefixMatch(rawNumber: String?): String {
        if (rawNumber.isNullOrBlank()) return ""
        val ascii = normalizePersianDigits(rawNumber.trim())
        val hasPlus = ascii.startsWith("+")
        val digits = ascii.filter { it.isDigit() }
        if (digits.isEmpty()) return ""
        return when {
            hasPlus && digits.startsWith("98") && digits.length >= 3 -> "0" + digits.substring(2)
            digits.startsWith("0098") && digits.length >= 5 -> "0" + digits.substring(4)
            hasPlus -> "00$digits"
            digits.startsWith("00") -> digits
            digits.startsWith("98") && digits.length >= 11 -> "0" + digits.substring(2)
            digits.startsWith("9") && digits.length == 10 && !digits.startsWith("909") -> "0$digits"
            else -> digits
        }
    }

    fun normalizePrefixForMatch(rawPrefix: String?): String {
        if (rawPrefix.isNullOrBlank()) return ""
        val ascii = normalizePersianDigits(rawPrefix.trim())
        val hasPlus = ascii.startsWith("+")
        val digits = ascii.filter { it.isDigit() }
        if (digits.isEmpty()) return ""
        return when {
            hasPlus && digits.startsWith("98") && digits.length >= 3 -> "0" + digits.substring(2)
            digits.startsWith("0098") && digits.length >= 5 -> "0" + digits.substring(4)
            hasPlus -> "00$digits"
            digits.startsWith("00") -> digits
            digits.startsWith("98") && digits.length >= 11 -> "0" + digits.substring(2)
            else -> digits
        }
    }

    /**
     * Returns the longest matching normalized prefix from [prefixes] for [rawNumber], or null if none match.
     * Supports Iranian prefixes (0942, ۰۹۴۲, +98942, 0098942, 942) and international prefixes (+44, 0044).
     */
    fun findBestPrefixMatch(rawNumber: String?, prefixes: List<String>): String? {
        if (prefixes.isEmpty() || isPrivateOrUnknownNumber(rawNumber)) return null
        val normalizedCaller = normalizeCallerForPrefixMatch(rawNumber)
        if (normalizedCaller.isBlank()) return null

        var bestMatch: String? = null
        var bestEffectiveLen = -1

        for (rawPrefix in prefixes) {
            val normPrefix = normalizePrefixForMatch(rawPrefix)
            if (normPrefix.length < 2) continue

            val directMatch = normalizedCaller.startsWith(normPrefix)
            val missingZeroMobileMatch = !directMatch &&
                normPrefix.startsWith("9") &&
                normPrefix.length in 3..9 &&
                !normPrefix.startsWith("900") &&
                !normPrefix.startsWith("909") &&
                normalizedCaller.startsWith("0$normPrefix")

            if (directMatch || missingZeroMobileMatch) {
                val effective = if (directMatch) normPrefix else "0$normPrefix"
                if (effective.length > bestEffectiveLen) {
                    bestEffectiveLen = effective.length
                    bestMatch = effective
                }
            }
        }
        return bestMatch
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

        if ((local.startsWith("09") && local.length in 10..11) ||
            (local.startsWith("9") && !local.startsWith("909") && local.length == 10)
        ) {
            return CallerCategory.UNKNOWN_MOBILE
        }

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

  const repeatCallerTrackerKt = `package ${config.packageName}

import android.content.Context

object RepeatCallerTracker {
    private const val PREFS_REPEAT = "dnd_plus_repeat_calls"
    private const val KEY_ENTRIES = "recent_entries"
    private const val MAX_RETAIN_MS = 35L * 60L * 1000L
    private const val MAX_ENTRIES = 25

    @Synchronized
    fun checkRepeatAndRecord(
        context: Context,
        rawNumber: String?,
        windowMinutes: Int
    ): Boolean {
        if (ContactUtils.isPrivateOrUnknownNumber(rawNumber)) return false
        val key = ContactUtils.normalizePhoneForMatch(rawNumber)
        if (key.length < 4) return false

        val now = System.currentTimeMillis()
        val windowMs = windowMinutes.coerceIn(1, 30) * 60L * 1000L

        val entries = loadEntries(context)
            .filter { (now - it.second) <= MAX_RETAIN_MS }
            .toMutableList()

        val wasCalledRecently = entries.any { (num, ts) ->
            num == key && (now - ts) in 4_000L..windowMs
        }

        entries.add(0, key to now)
        saveEntries(context, entries.take(MAX_ENTRIES))
        return wasCalledRecently
    }

    private fun loadEntries(context: Context): List<Pair<String, Long>> {
        val raw = context.applicationContext
            .getSharedPreferences(PREFS_REPEAT, Context.MODE_PRIVATE)
            .getString(KEY_ENTRIES, "")
            .orEmpty()
        if (raw.isBlank()) return emptyList()
        return raw.split("\\n").mapNotNull { line ->
            val parts = line.split("|")
            if (parts.size != 2) null
            else {
                val ts = parts[1].toLongOrNull() ?: return@mapNotNull null
                parts[0] to ts
            }
        }
    }

    private fun saveEntries(context: Context, list: List<Pair<String, Long>>) {
        val serialized = list.joinToString("\\n") { "\${it.first}|\${it.second}" }
        context.applicationContext
            .getSharedPreferences(PREFS_REPEAT, Context.MODE_PRIVATE)
            .edit()
            .putString(KEY_ENTRIES, serialized)
            .apply()
    }
}
`;

  const scheduleManagerKt = `package ${config.packageName}

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Build
import java.util.Calendar

object ScheduleManager {
    const val ACTION_SLEEP_TIMER_END = "${config.packageName}.ACTION_SLEEP_TIMER_END"
    const val ACTION_SCHEDULE_START = "${config.packageName}.ACTION_SCHEDULE_START"
    const val ACTION_SCHEDULE_END = "${config.packageName}.ACTION_SCHEDULE_END"

    private const val REQ_SLEEP_TIMER = 8101
    private const val REQ_SCHEDULE_START = 8102
    private const val REQ_SCHEDULE_END = 8103

    fun startSleepTimer(context: Context, durationMinutes: Int): Long {
        val appCtx = context.applicationContext
        val endMs = System.currentTimeMillis() + durationMinutes * 60L * 1000L
        AppPrefs.setSleepTimerEndMs(appCtx, endMs)
        scheduleAlarmAt(appCtx, REQ_SLEEP_TIMER, ACTION_SLEEP_TIMER_END, endMs)
        return endMs
    }

    fun cancelSleepTimer(context: Context) {
        val appCtx = context.applicationContext
        AppPrefs.setSleepTimerEndMs(appCtx, 0L)
        cancelAlarm(appCtx, REQ_SLEEP_TIMER, ACTION_SLEEP_TIMER_END)
    }

    fun rescheduleNightlySchedule(context: Context) {
        val appCtx = context.applicationContext
        cancelAlarm(appCtx, REQ_SCHEDULE_START, ACTION_SCHEDULE_START)
        cancelAlarm(appCtx, REQ_SCHEDULE_END, ACTION_SCHEDULE_END)

        if (!AppPrefs.isScheduleEnabled(appCtx)) return

        val days = AppPrefs.getScheduleDays(appCtx)
        val startMin = AppPrefs.getScheduleStartMin(appCtx)
        val endMin = AppPrefs.getScheduleEndMin(appCtx)

        val nextStart = computeNextOccurrence(startMin, days, shiftEndDayForOvernight = false, startMin = startMin)
        val nextEnd = computeNextOccurrence(endMin, days, shiftEndDayForOvernight = (endMin <= startMin), startMin = startMin)

        if (nextStart != null) {
            scheduleAlarmAt(appCtx, REQ_SCHEDULE_START, ACTION_SCHEDULE_START, nextStart)
        }
        if (nextEnd != null) {
            scheduleAlarmAt(appCtx, REQ_SCHEDULE_END, ACTION_SCHEDULE_END, nextEnd)
        }
    }

    fun rescheduleAll(context: Context) {
        val appCtx = context.applicationContext
        val timerEnd = AppPrefs.getSleepTimerEndMs(appCtx)
        if (timerEnd > 0L) {
            if (timerEnd <= System.currentTimeMillis()) {
                AppPrefs.setSleepTimerEndMs(appCtx, 0L)
                if (AppPrefs.isEnabled(appCtx)) {
                    DndUtils.applySleepMode(appCtx, enableSleep = false)
                    DndPlusTileService.requestSync(appCtx)
                }
            } else {
                scheduleAlarmAt(appCtx, REQ_SLEEP_TIMER, ACTION_SLEEP_TIMER_END, timerEnd)
            }
        }
        rescheduleNightlySchedule(appCtx)
    }

    private fun computeNextOccurrence(
        targetMinuteOfDay: Int,
        enabledDays: Set<Int>,
        shiftEndDayForOvernight: Boolean,
        startMin: Int
    ): Long? {
        if (enabledDays.isEmpty()) return null
        val now = Calendar.getInstance()
        val hour = targetMinuteOfDay / 60
        val minute = targetMinuteOfDay % 60

        for (offsetDays in 0..7) {
            val candidate = (now.clone() as Calendar).apply {
                add(Calendar.DAY_OF_YEAR, offsetDays)
                set(Calendar.HOUR_OF_DAY, hour)
                set(Calendar.MINUTE, minute)
                set(Calendar.SECOND, 0)
                set(Calendar.MILLISECOND, 0)
            }
            if (candidate.timeInMillis <= now.timeInMillis + 1500L) continue

            val checkCal = if (shiftEndDayForOvernight && targetMinuteOfDay <= startMin) {
                (candidate.clone() as Calendar).apply { add(Calendar.DAY_OF_YEAR, -1) }
            } else {
                candidate
            }
            val dayOfWeek = checkCal.get(Calendar.DAY_OF_WEEK)
            if (enabledDays.contains(dayOfWeek)) {
                return candidate.timeInMillis
            }
        }
        return null
    }

    private fun scheduleAlarmAt(context: Context, reqCode: Int, action: String, triggerAtMs: Long) {
        val am = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
        val intent = Intent(context, ScheduleReceiver::class.java).apply {
            this.action = action
        }
        val pi = PendingIntent.getBroadcast(
            context,
            reqCode,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val canExact = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            am.canScheduleExactAlarms()
        } else {
            true
        }

        try {
            if (canExact) {
                am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAtMs, pi)
            } else {
                am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAtMs, pi)
            }
        } catch (_: SecurityException) {
            am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAtMs, pi)
        }
    }

    private fun cancelAlarm(context: Context, reqCode: Int, action: String) {
        val am = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
        val intent = Intent(context, ScheduleReceiver::class.java).apply {
            this.action = action
        }
        val pi = PendingIntent.getBroadcast(
            context,
            reqCode,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        am.cancel(pi)
    }
}
`;

  const scheduleReceiverKt = `package ${config.packageName}

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

class ScheduleReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val appCtx = context.applicationContext
        when (intent.action) {
            ScheduleManager.ACTION_SLEEP_TIMER_END -> {
                AppPrefs.setSleepTimerEndMs(appCtx, 0L)
                DndUtils.applySleepMode(appCtx, enableSleep = false)
                DndPlusTileService.requestSync(appCtx)
                CallLogStore.append(appCtx, "TIMER END -> حالت خواب و DND خاموش شد")
            }

            ScheduleManager.ACTION_SCHEDULE_START -> {
                DndUtils.applySleepMode(appCtx, enableSleep = true)
                DndPlusTileService.requestSync(appCtx)
                ScheduleManager.rescheduleNightlySchedule(appCtx)
                CallLogStore.append(appCtx, "SCHEDULE START -> حالت خواب خودکار فعال شد")
            }

            ScheduleManager.ACTION_SCHEDULE_END -> {
                AppPrefs.setSleepTimerEndMs(appCtx, 0L)
                DndUtils.applySleepMode(appCtx, enableSleep = false)
                DndPlusTileService.requestSync(appCtx)
                ScheduleManager.rescheduleNightlySchedule(appCtx)
                CallLogStore.append(appCtx, "SCHEDULE END -> حالت خواب خودکار خاموش شد")
            }
        }
    }
}
`;

  const localeHelperKt = `package ${config.packageName}

import android.content.Context
import android.content.res.Configuration
import androidx.appcompat.app.AppCompatDelegate
import java.util.Locale

object LocaleHelper {

    fun applySavedTheme(context: Context) {
        val mode = when (AppPrefs.getThemeMode(context)) {
            AppPrefs.THEME_LIGHT -> AppCompatDelegate.MODE_NIGHT_NO
            AppPrefs.THEME_DARK -> AppCompatDelegate.MODE_NIGHT_YES
            else -> AppCompatDelegate.MODE_NIGHT_FOLLOW_SYSTEM
        }
        AppCompatDelegate.setDefaultNightMode(mode)
    }

    fun wrap(context: Context): Context {
        val lang = AppPrefs.getAppLanguage(context)
        if (lang == AppPrefs.LANG_AUTO) return context
        val locale = Locale(lang)
        Locale.setDefault(locale)
        val config = Configuration(context.resources.configuration)
        config.setLocale(locale)
        config.setLayoutDirection(locale)
        return context.createConfigurationContext(config)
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
            ScheduleManager.cancelSleepTimer(appContext)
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
                    CallLogStore.append(context, "RINGING [no extra] skipped")
                    return
                }

                if (!SimUtils.isMatchingSimFilter(context, intent)) {
                    val slot = SimUtils.resolveSimSlotIndex(context, intent)
                    val simLabel = if (slot != null) "SIM \${slot + 1}" else "Other SIM"
                    CallLogStore.append(context, "CALL SKIP -> $simLabel filtered out")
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
            CallLogStore.append(context, "CALL SKIP (\${incomingNumber ?: "Private"}) -> DND scope not met")
            return
        }

        val isEn = AppPrefs.getAppLanguage(context) == AppPrefs.LANG_EN
        val classification = ContactUtils.classifyCaller(context, incomingNumber)
        val displayCaller = when {
            !classification.displayName.isNullOrBlank() && !incomingNumber.isNullOrBlank() ->
                "\${classification.displayName}\\n$incomingNumber"
            !classification.displayName.isNullOrBlank() ->
                classification.displayName
            !incomingNumber.isNullOrBlank() ->
                incomingNumber
            else ->
                if (isEn) "Private / Hidden Number" else "شماره Private / مخفی"
        }
        val shortCaller = classification.displayName ?: incomingNumber ?: "Private"

        // 1. Check Muted blocklist first
        if (ContactUtils.matchesNumberList(incomingNumber, AppPrefs.getMutedNumbers(context))) {
            CallLogStore.append(context, "CALL MUTED -> $shortCaller [Blocklist]")
            return
        }

        // 2. Always track repeat timestamps for non-private callers
        val repeatWindow = AppPrefs.getRepeatWindowMinutes(context)
        val isRepeatUrgent = RepeatCallerTracker.checkRepeatAndRecord(context, incomingNumber, repeatWindow)

        // 3. Check VIP whitelist (specific number overrides prefix rules)
        if (ContactUtils.matchesNumberList(incomingNumber, AppPrefs.getVipNumbers(context))) {
            val vipLabel = if (isEn) "VIP Whitelist" else "فهرست VIP"
            CallLogStore.append(context, "CALL ALARM -> $shortCaller [VIP]")
            CallAlertService.triggerCallAlert(context, displayCaller, vipLabel)
            return
        }

        // 4. Prefix rules (longest match wins; ties default to blocked for quiet sleep)
        val allowedPrefix = ContactUtils.findBestPrefixMatch(incomingNumber, AppPrefs.getAllowedPrefixes(context))
        val blockedPrefix = ContactUtils.findBestPrefixMatch(incomingNumber, AppPrefs.getBlockedPrefixes(context))
        if (blockedPrefix != null && (allowedPrefix == null || blockedPrefix.length >= allowedPrefix.length)) {
            CallLogStore.append(context, "CALL MUTED -> $shortCaller [Prefix $blockedPrefix]")
            return
        }
        if (allowedPrefix != null) {
            val prefixLabel = if (isEn) "Allowed Prefix ($allowedPrefix)" else "پیش‌شماره مجاز ($allowedPrefix)"
            CallLogStore.append(context, "CALL ALARM -> $shortCaller [Prefix $allowedPrefix]")
            CallAlertService.triggerCallAlert(context, displayCaller, prefixLabel)
            return
        }

        // 5. Category rules
        val categoryEnabled = AppPrefs.isCallCategoryEnabled(context, classification.category)
        if (categoryEnabled) {
            val catLabel = classification.category.label(context)
            CallLogStore.append(context, "CALL ALARM -> $shortCaller [$catLabel]")
            CallAlertService.triggerCallAlert(context, displayCaller, catLabel)
            return
        }

        // 6. Emergency Repeat Caller Bypass
        if (AppPrefs.isRepeatBypassEnabled(context) && isRepeatUrgent) {
            val repeatLabel = if (isEn) {
                "Repeated Urgent Call (\${repeatWindow}m)"
            } else {
                "تماس تکراری اضطراری (\${repeatWindow} دقیقه)"
            }
            CallLogStore.append(context, "CALL REPEAT BYPASS -> $shortCaller [\${repeatWindow}m]")
            CallAlertService.triggerCallAlert(context, displayCaller, repeatLabel)
            return
        }

        CallLogStore.append(context, "CALL SILENT -> $shortCaller [\${classification.category.label(context)}]")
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
import android.telephony.TelephonyManager
import androidx.core.app.NotificationCompat
import androidx.core.content.ContextCompat

class CallAlertService : Service() {

    private var mediaPlayer: MediaPlayer? = null
    private var wakeLock: PowerManager.WakeLock? = null
    private var dynamicCallReceiver: CallReceiver? = null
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
    private var fadeInRunnable: Runnable? = null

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
        private const val ACTION_TRIGGER_CALL_ALERT = "${config.packageName}.ACTION_TRIGGER_CALL_ALERT"
        private const val ACTION_STOP_ALERT = "${config.packageName}.ACTION_STOP_ALERT"

        private const val EXTRA_CALLER = "extra_caller"
        private const val EXTRA_CATEGORY = "extra_category"
        private const val ACTION_VOLUME_CHANGED = "android.media.VOLUME_CHANGED_ACTION"
        private const val FADE_IN_DURATION_MS = 12_000L
        private const val FADE_IN_STEP_MS = 400L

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
            val isEn = AppPrefs.getAppLanguage(context) == AppPrefs.LANG_EN
            val cat = if (isEn) "Manual Test / Active Rules" else "تست / قوانین انتخابی شما"
            triggerCallAlert(context, callerDisplay, cat)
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
            ACTION_TRIGGER_CALL_ALERT -> {
                val isEn = AppPrefs.getAppLanguage(this) == AppPrefs.LANG_EN
                val caller = intent.getStringExtra(EXTRA_CALLER) ?: if (isEn) "Unknown Number" else "شماره ناشناس"
                val category = intent.getStringExtra(EXTRA_CATEGORY) ?: if (isEn) "Call Rules" else "قوانین تماس"
                startFullAlarmSession(
                    badge = if (isEn) "Incoming call in Sleep Mode" else "تماس ورودی در حالت خواب",
                    caller = caller,
                    category = category,
                    notifTitle = if (isEn) "Call Alert ($category)" else "هشدار تماس ($category)"
                )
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
        playAlarmAudio()
        if (AppPrefs.isAlertVibrateEnabled(this)) {
            startVibration()
        }
        mainHandler.removeCallbacks(autoStopAlertRunnable)
        mainHandler.postDelayed(autoStopAlertRunnable, durationMs)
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
        if (dynamicCallReceiver != null) return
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
                            CallLogStore.append(context, "STOP -> Power key (screen off)")
                            stopActiveAlertOnly()
                        }
                    }

                    Intent.ACTION_SCREEN_ON -> {
                        if (elapsed > 1500L) {
                            CallLogStore.append(context, "STOP -> Power key (screen on)")
                            stopActiveAlertOnly()
                        }
                    }

                    ACTION_VOLUME_CHANGED -> {
                        if (elapsed > 500L) {
                            CallLogStore.append(context, "STOP -> Volume button")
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
                    CallLogStore.append(this@CallAlertService, "STOP -> Volume changed")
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
        val isEn = AppPrefs.getAppLanguage(this) == AppPrefs.LANG_EN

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
            .addAction(android.R.drawable.ic_media_pause, if (isEn) "Stop" else "قطع", stopPendingIntent)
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

    private fun playAlarmAudio() {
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
        val targetVolume = if (autoRingVol) {
            (sleepVolPercent / 100f).coerceIn(0.05f, 1.0f)
        } else {
            1.0f
        }
        val fadeIn = AppPrefs.isFadeInEnabled(this)
        val initialVolume = if (fadeIn) (targetVolume * 0.15f).coerceAtLeast(0.04f) else targetVolume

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
            player.setVolume(initialVolume, initialVolume)
            player.prepare()
            player.start()
            mediaPlayer = player

            if (fadeIn && initialVolume < targetVolume) {
                startFadeInRamp(initialVolume, targetVolume)
            }
        } catch (e: Exception) {
            CallLogStore.append(this, "MediaPlayer error: \${e.message}")
            player.release()
        }
    }

    private fun startFadeInRamp(startVol: Float, targetVol: Float) {
        stopFadeInRamp()
        val startElapsed = SystemClock.elapsedRealtime()
        val runnable = object : Runnable {
            override fun run() {
                val mp = mediaPlayer ?: return
                if (!isAlertActive) return
                val elapsed = SystemClock.elapsedRealtime() - startElapsed
                val progress = (elapsed.toFloat() / FADE_IN_DURATION_MS).coerceIn(0f, 1f)
                val vol = startVol + (targetVol - startVol) * progress
                try {
                    mp.setVolume(vol, vol)
                } catch (_: Exception) {
                }
                if (progress < 1f) {
                    mainHandler.postDelayed(this, FADE_IN_STEP_MS)
                }
            }
        }
        fadeInRunnable = runnable
        mainHandler.postDelayed(runnable, FADE_IN_STEP_MS)
    }

    private fun stopFadeInRamp() {
        fadeInRunnable?.let { mainHandler.removeCallbacks(it) }
        fadeInRunnable = null
    }

    @Suppress("DEPRECATION")
    private fun startVibration() {
        try {
            val vibrator: Vibrator? = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                val vm = getSystemService(Context.VIBRATOR_MANAGER_SERVICE) as? VibratorManager
                vm?.defaultVibrator
            } else {
                getSystemService(Context.VIBRATOR_SERVICE) as? Vibrator
            }
            if (vibrator == null || !vibrator.hasVibrator()) return

            val pattern = longArrayOf(0, 500, 400, 500)
            val effect = VibrationEffect.createWaveform(pattern, 0)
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
        stopFadeInRamp()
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
        }
    }

    private fun buildMonitorNotification(): Notification {
        val isEn = AppPrefs.getAppLanguage(this) == AppPrefs.LANG_EN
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
            .setContentText(if (isEn) "Active" else "فعال")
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

    override fun attachBaseContext(newBase: Context) {
        super.attachBaseContext(LocaleHelper.wrap(newBase))
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        LocaleHelper.applySavedTheme(this)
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

        val btnDismiss = findViewById<Button>(R.id.btnDismissAlert)
        val isEn = AppPrefs.getAppLanguage(this) == AppPrefs.LANG_EN
        btnDismiss.text = if (isEn) "Dismiss Alarm" else "قطع آلارم"
        btnDismiss.setOnClickListener {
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
        val isEn = AppPrefs.getAppLanguage(this) == AppPrefs.LANG_EN
        val caller = intent.getStringExtra(EXTRA_CALLER_TEXT) ?: if (isEn) "Unknown Number" else "شماره ناشناس"
        val badge = intent.getStringExtra(EXTRA_BADGE_TEXT) ?: if (isEn) "Incoming Call in Sleep Mode" else "تماس ورودی در حالت خواب"
        val category = intent.getStringExtra(EXTRA_CATEGORY_TEXT) ?: if (isEn) "Alert Rule Matched" else "مطابق قوانین هشدار شما"

        findViewById<TextView>(R.id.tvAlertBadge).text = badge
        findViewById<TextView>(R.id.tvAlertCaller).text = caller
        findViewById<TextView>(R.id.tvAlertCategory).text = category

        findViewById<TextView>(R.id.tvDismissHint).text =
            when {
                AppPrefs.isHardwareKeyDismissEnabled(this) && isEn ->
                    "Press Power, Volume keys, or button below to dismiss"
                AppPrefs.isHardwareKeyDismissEnabled(this) ->
                    "برای قطع صدا کلید پاور، ولوم یا دکمه زیر را بزنید"
                isEn ->
                    "Tap the button below to dismiss"
                else ->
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
            val isEn = AppPrefs.getAppLanguage(this) == AppPrefs.LANG_EN
            tile.subtitle = when {
                isEnabled && isEn -> "Sleep Mode Active"
                isEnabled -> "حالت خواب فعال"
                isEn -> "Off"
                else -> "خاموش"
            }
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
        val appCtx = context.applicationContext
        ScheduleManager.rescheduleAll(appCtx)
        if (AppPrefs.isEnabled(appCtx)) {
            CallAlertService.startMonitor(appCtx)
        }
    }
}
`;

  const mainActivityKt = `package ${config.packageName}

import android.Manifest
import android.app.Activity
import android.app.NotificationManager
import android.app.StatusBarManager
import android.app.TimePickerDialog
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.drawable.Icon
import android.media.RingtoneManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.OpenableColumns
import android.provider.Settings
import android.text.InputType
import android.view.View
import android.widget.Button
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.SeekBar
import android.widget.TextView
import android.widget.Toast
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AlertDialog
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import androidx.core.content.IntentCompat
import com.google.android.material.button.MaterialButton
import com.google.android.material.button.MaterialButtonToggleGroup
import com.google.android.material.switchmaterial.SwitchMaterial
import java.util.Calendar
import java.util.Locale
import kotlin.math.ceil

class MainActivity : AppCompatActivity() {

    private lateinit var btnLangToggle: MaterialButton
    private lateinit var btnThemeToggle: MaterialButton
    private lateinit var tvDndBadge: TextView

    // Profiles
    private lateinit var toggleProfile: MaterialButtonToggleGroup
    private lateinit var tvProfileDesc: TextView

    // Master & Schedule
    private lateinit var tvServiceTitle: TextView
    private lateinit var tvServiceSub: TextView
    private lateinit var switchEnable: SwitchMaterial
    private lateinit var switchSyncDnd: SwitchMaterial
    private lateinit var toggleSimFilter: MaterialButtonToggleGroup
    private lateinit var toggleDndScope: MaterialButtonToggleGroup
    private lateinit var tvDndScopeDesc: TextView
    private lateinit var tvTimerStatus: TextView
    private lateinit var toggleSleepTimer: MaterialButtonToggleGroup
    private lateinit var switchScheduleEnabled: SwitchMaterial
    private lateinit var layoutScheduleOptions: LinearLayout
    private lateinit var btnScheduleStart: MaterialButton
    private lateinit var btnScheduleEnd: MaterialButton
    private lateinit var toggleScheduleDays: MaterialButtonToggleGroup

    // Call filters, repeat bypass & exceptions
    private lateinit var switchCallEnabled: SwitchMaterial
    private lateinit var layoutCallOptions: LinearLayout
    private lateinit var switchCallPrivate: SwitchMaterial
    private lateinit var switchCallUnknownMobile: SwitchMaterial
    private lateinit var switchCallUnknownLandline: SwitchMaterial
    private lateinit var switchCallUnknownService: SwitchMaterial
    private lateinit var switchCallStarred: SwitchMaterial
    private lateinit var switchCallSaved: SwitchMaterial
    private lateinit var switchRepeatBypass: SwitchMaterial
    private lateinit var layoutRepeatWindow: LinearLayout
    private lateinit var toggleRepeatWindow: MaterialButtonToggleGroup
    private lateinit var tvExceptionsSummary: TextView
    private lateinit var tvPrefixSummary: TextView

    // Audio & Behavior
    private lateinit var tvSoundPath: TextView
    private lateinit var switchAutoVolume: SwitchMaterial
    private lateinit var layoutVolumeSliders: LinearLayout
    private lateinit var tvSleepVolumeValue: TextView
    private lateinit var seekSleepVolume: SeekBar
    private lateinit var tvAwakeVolumeValue: TextView
    private lateinit var seekAwakeVolume: SeekBar
    private lateinit var switchFadeIn: SwitchMaterial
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
    private var suppressControlSync = false

    private val dayButtonsMap by lazy {
        mapOf(
            R.id.btnDaySat to Calendar.SATURDAY,
            R.id.btnDaySun to Calendar.SUNDAY,
            R.id.btnDayMon to Calendar.MONDAY,
            R.id.btnDayTue to Calendar.TUESDAY,
            R.id.btnDayWed to Calendar.WEDNESDAY,
            R.id.btnDayThu to Calendar.THURSDAY,
            R.id.btnDayFri to Calendar.FRIDAY
        )
    }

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
            } ?: resolveFileName(pickedUri) ?: tr("زنگ انتخاب‌شده", "Selected Ringtone")

            prefs.edit()
                .putString(AppPrefs.KEY_SOUND_URI, pickedUri.toString())
                .putString(AppPrefs.KEY_SOUND_NAME, title)
                .apply()
            Toast.makeText(this, tr("صدای آلارم ذخیره شد: $title", "Saved sound: $title"), Toast.LENGTH_SHORT).show()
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
            val displayName = resolveFileName(uri) ?: tr("فایل صوتی انتخاب‌شده", "Custom Audio")
            AppPrefs.prefs(this)
                .edit()
                .putString(AppPrefs.KEY_SOUND_URI, uri.toString())
                .putString(AppPrefs.KEY_SOUND_NAME, displayName)
                .apply()
            Toast.makeText(this, tr("فایل صوتی ذخیره شد", "Audio file saved"), Toast.LENGTH_SHORT).show()
            updateStatusUi()
        }
    }

    override fun attachBaseContext(newBase: Context) {
        super.attachBaseContext(LocaleHelper.wrap(newBase))
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        LocaleHelper.applySavedTheme(this)
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main)

        bindViews()
        syncControlsFromPrefs()
        bindListeners()
        updateStatusUi()
    }

    private fun isEn(): Boolean = AppPrefs.getAppLanguage(this) == AppPrefs.LANG_EN

    private fun tr(fa: String, en: String): String = if (isEn()) en else fa

    private fun bindViews() {
        btnLangToggle = findViewById(R.id.btnLangToggle)
        btnThemeToggle = findViewById(R.id.btnThemeToggle)
        tvDndBadge = findViewById(R.id.tvDndBadge)

        toggleProfile = findViewById(R.id.toggleProfile)
        tvProfileDesc = findViewById(R.id.tvProfileDesc)

        tvServiceTitle = findViewById(R.id.tvServiceTitle)
        tvServiceSub = findViewById(R.id.tvServiceSub)
        switchEnable = findViewById(R.id.switchEnable)
        switchSyncDnd = findViewById(R.id.switchSyncDnd)
        toggleSimFilter = findViewById(R.id.toggleSimFilter)
        toggleDndScope = findViewById(R.id.toggleDndScope)
        tvDndScopeDesc = findViewById(R.id.tvDndScopeDesc)
        tvTimerStatus = findViewById(R.id.tvTimerStatus)
        toggleSleepTimer = findViewById(R.id.toggleSleepTimer)
        switchScheduleEnabled = findViewById(R.id.switchScheduleEnabled)
        layoutScheduleOptions = findViewById(R.id.layoutScheduleOptions)
        btnScheduleStart = findViewById(R.id.btnScheduleStart)
        btnScheduleEnd = findViewById(R.id.btnScheduleEnd)
        toggleScheduleDays = findViewById(R.id.toggleScheduleDays)

        switchCallEnabled = findViewById(R.id.switchCallEnabled)
        layoutCallOptions = findViewById(R.id.layoutCallOptions)
        switchCallPrivate = findViewById(R.id.switchCallPrivate)
        switchCallUnknownMobile = findViewById(R.id.switchCallUnknownMobile)
        switchCallUnknownLandline = findViewById(R.id.switchCallUnknownLandline)
        switchCallUnknownService = findViewById(R.id.switchCallUnknownService)
        switchCallStarred = findViewById(R.id.switchCallStarred)
        switchCallSaved = findViewById(R.id.switchCallSaved)
        switchRepeatBypass = findViewById(R.id.switchRepeatBypass)
        layoutRepeatWindow = findViewById(R.id.layoutRepeatWindow)
        toggleRepeatWindow = findViewById(R.id.toggleRepeatWindow)
        tvExceptionsSummary = findViewById(R.id.tvExceptionsSummary)
        tvPrefixSummary = findViewById(R.id.tvPrefixSummary)

        tvSoundPath = findViewById(R.id.tvSoundPath)
        switchAutoVolume = findViewById(R.id.switchAutoVolume)
        layoutVolumeSliders = findViewById(R.id.layoutVolumeSliders)
        tvSleepVolumeValue = findViewById(R.id.tvSleepVolumeValue)
        seekSleepVolume = findViewById(R.id.seekSleepVolume)
        tvAwakeVolumeValue = findViewById(R.id.tvAwakeVolumeValue)
        seekAwakeVolume = findViewById(R.id.seekAwakeVolume)
        switchFadeIn = findViewById(R.id.switchFadeIn)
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

    private fun syncControlsFromPrefs() {
        suppressControlSync = true
        val prefs = AppPrefs.prefs(this)
        val isEnabled = AppPrefs.isEnabled(this)

        switchEnable.isChecked = isEnabled
        switchSyncDnd.isChecked = AppPrefs.isSyncSystemDnd(this)

        when (AppPrefs.getActiveProfile(this)) {
            AppPrefs.PROFILE_NIGHT -> toggleProfile.check(R.id.btnProfileNight)
            AppPrefs.PROFILE_NAP -> toggleProfile.check(R.id.btnProfileNap)
            AppPrefs.PROFILE_MEETING -> toggleProfile.check(R.id.btnProfileMeeting)
            else -> toggleProfile.clearChecked()
        }
        updateProfileDesc()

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

        val schedEnabled = AppPrefs.isScheduleEnabled(this)
        switchScheduleEnabled.isChecked = schedEnabled
        layoutScheduleOptions.visibility = if (schedEnabled) View.VISIBLE else View.GONE
        updateScheduleButtonsText()
        val enabledDays = AppPrefs.getScheduleDays(this)
        for ((btnId, calDay) in dayButtonsMap) {
            if (enabledDays.contains(calDay)) {
                toggleScheduleDays.check(btnId)
            } else {
                toggleScheduleDays.uncheck(btnId)
            }
        }

        val callEnabled = AppPrefs.isCallEnabled(this)
        switchCallEnabled.isChecked = callEnabled
        layoutCallOptions.visibility = if (callEnabled) View.VISIBLE else View.GONE
        switchCallPrivate.isChecked = prefs.getBoolean(AppPrefs.KEY_CALL_PRIVATE, true)
        switchCallUnknownMobile.isChecked = prefs.getBoolean(AppPrefs.KEY_CALL_UNKNOWN_MOBILE, true)
        switchCallUnknownLandline.isChecked = prefs.getBoolean(AppPrefs.KEY_CALL_UNKNOWN_LANDLINE, true)
        switchCallUnknownService.isChecked = prefs.getBoolean(AppPrefs.KEY_CALL_UNKNOWN_SERVICE, true)
        switchCallStarred.isChecked = prefs.getBoolean(AppPrefs.KEY_CALL_STARRED_CONTACTS, false)
        switchCallSaved.isChecked = prefs.getBoolean(AppPrefs.KEY_CALL_SAVED_CONTACTS, false)

        val repeatOn = AppPrefs.isRepeatBypassEnabled(this)
        switchRepeatBypass.isChecked = repeatOn
        layoutRepeatWindow.visibility = if (repeatOn) View.VISIBLE else View.GONE
        when (AppPrefs.getRepeatWindowMinutes(this)) {
            3 -> toggleRepeatWindow.check(R.id.btnRepeat3)
            10 -> toggleRepeatWindow.check(R.id.btnRepeat10)
            else -> toggleRepeatWindow.check(R.id.btnRepeat5)
        }

        val autoVol = AppPrefs.isAutoRingVolume(this)
        val sleepVol = AppPrefs.getSleepVolumePercent(this)
        val awakeVol = AppPrefs.getAwakeVolumePercent(this)
        switchAutoVolume.isChecked = autoVol
        seekSleepVolume.progress = sleepVol - 10
        seekAwakeVolume.progress = awakeVol - 10
        tvSleepVolumeValue.text = "\${sleepVol}%"
        tvAwakeVolumeValue.text = "\${awakeVol}%"
        layoutVolumeSliders.visibility = if (autoVol) View.VISIBLE else View.GONE

        switchFadeIn.isChecked = AppPrefs.isFadeInEnabled(this)

        val durationSec = AppPrefs.getAlarmDurationSec(this)
        seekAlarmDuration.progress = ((durationSec - 10) / 5).coerceIn(0, 22)
        tvAlarmDurationValue.text = getString(R.string.seconds_unit, durationSec)

        switchWakeScreen.isChecked = AppPrefs.isWakeScreenEnabled(this)
        switchVibrate.isChecked = AppPrefs.isAlertVibrateEnabled(this)
        switchHardwareDismiss.isChecked = AppPrefs.isHardwareKeyDismissEnabled(this)

        if (isEnabled) {
            CallAlertService.startMonitor(this)
        } else {
            CallAlertService.stopMonitor(this)
        }
        suppressControlSync = false
    }

    private fun bindListeners() {
        val prefs = AppPrefs.prefs(this)

        btnLangToggle.setOnClickListener {
            val next = if (AppPrefs.getAppLanguage(this) == AppPrefs.LANG_EN) {
                AppPrefs.LANG_FA
            } else {
                AppPrefs.LANG_EN
            }
            prefs.edit().putString(AppPrefs.KEY_APP_LANG, next).apply()
            recreate()
        }

        btnThemeToggle.setOnClickListener {
            val next = when (AppPrefs.getThemeMode(this)) {
                AppPrefs.THEME_SYSTEM -> AppPrefs.THEME_DARK
                AppPrefs.THEME_DARK -> AppPrefs.THEME_LIGHT
                else -> AppPrefs.THEME_SYSTEM
            }
            prefs.edit().putString(AppPrefs.KEY_THEME_MODE, next).apply()
            LocaleHelper.applySavedTheme(this)
            updateThemeButtonLabel()
        }

        toggleProfile.addOnButtonCheckedListener { _, checkedId, isChecked ->
            if (suppressControlSync || !isChecked) return@addOnButtonCheckedListener
            val profile = when (checkedId) {
                R.id.btnProfileNight -> AppPrefs.PROFILE_NIGHT
                R.id.btnProfileNap -> AppPrefs.PROFILE_NAP
                R.id.btnProfileMeeting -> AppPrefs.PROFILE_MEETING
                else -> return@addOnButtonCheckedListener
            }
            AppPrefs.applyProfile(this, profile)
            if (profile == AppPrefs.PROFILE_NAP) {
                ScheduleManager.startSleepTimer(this, 60)
                DndUtils.applySleepMode(this, enableSleep = true)
                DndPlusTileService.requestSync(this)
            }
            syncControlsFromPrefs()
            requestMissingPermissionsIfNeeded()
            updateStatusUi()
        }

        switchEnable.setOnCheckedChangeListener { _, isChecked ->
            if (suppressMasterSwitchListener || suppressControlSync) return@setOnCheckedChangeListener
            if (isChecked) {
                requestMissingPermissionsIfNeeded()
            }
            val ok = DndUtils.applySleepMode(this, enableSleep = isChecked)
            if (!ok && isChecked) {
                Toast.makeText(
                    this,
                    tr(
                        "برای تغییر خودکار DND، مجوز تغییر DND را در پایین صفحه تایید کنید",
                        "Grant DND access below to toggle Do Not Disturb automatically"
                    ),
                    Toast.LENGTH_LONG
                ).show()
            }
            DndPlusTileService.requestSync(this)
            updateStatusUi()
        }

        switchSyncDnd.setOnCheckedChangeListener { _, isChecked ->
            if (suppressControlSync) return@setOnCheckedChangeListener
            markProfileCustom()
            prefs.edit().putBoolean(AppPrefs.KEY_SYNC_SYSTEM_DND, isChecked).apply()
            if (isChecked && !DndUtils.hasDndPolicyAccess(this)) {
                startActivity(Intent(Settings.ACTION_NOTIFICATION_POLICY_ACCESS_SETTINGS))
            }
        }

        toggleSimFilter.addOnButtonCheckedListener { _, checkedId, isChecked ->
            if (suppressControlSync || !isChecked) return@addOnButtonCheckedListener
            val value = when (checkedId) {
                R.id.btnSim1 -> AppPrefs.SIM_1_ONLY
                R.id.btnSim2 -> AppPrefs.SIM_2_ONLY
                else -> AppPrefs.SIM_ALL
            }
            prefs.edit().putString(AppPrefs.KEY_SIM_FILTER, value).apply()
            updateStatusUi()
        }

        toggleDndScope.addOnButtonCheckedListener { _, checkedId, isChecked ->
            if (suppressControlSync || !isChecked) return@addOnButtonCheckedListener
            markProfileCustom()
            val scope = when (checkedId) {
                R.id.btnDndPriority -> AppPrefs.DND_SCOPE_PRIORITY_ALARMS
                R.id.btnDndAlways -> AppPrefs.DND_SCOPE_ALWAYS
                else -> AppPrefs.DND_SCOPE_NOT_ALLOW_ALL
            }
            prefs.edit().putString(AppPrefs.KEY_DND_SCOPE, scope).apply()
            updateDndScopeDescription(scope)
        }

        toggleSleepTimer.addOnButtonCheckedListener { _, checkedId, isChecked ->
            if (suppressControlSync || !isChecked) return@addOnButtonCheckedListener
            val minutes = when (checkedId) {
                R.id.btnTimer30 -> 30
                R.id.btnTimer60 -> 60
                R.id.btnTimer120 -> 120
                else -> 0
            }
            if (minutes > 0) {
                ScheduleManager.startSleepTimer(this, minutes)
                if (!AppPrefs.isEnabled(this)) {
                    suppressMasterSwitchListener = true
                    switchEnable.isChecked = true
                    suppressMasterSwitchListener = false
                    DndUtils.applySleepMode(this, enableSleep = true)
                    DndPlusTileService.requestSync(this)
                }
            } else {
                ScheduleManager.cancelSleepTimer(this)
            }
            updateStatusUi()
        }

        switchScheduleEnabled.setOnCheckedChangeListener { _, isChecked ->
            if (suppressControlSync) return@setOnCheckedChangeListener
            prefs.edit().putBoolean(AppPrefs.KEY_SCHEDULE_ENABLED, isChecked).apply()
            layoutScheduleOptions.visibility = if (isChecked) View.VISIBLE else View.GONE
            ScheduleManager.rescheduleNightlySchedule(this)
        }

        btnScheduleStart.setOnClickListener {
            val cur = AppPrefs.getScheduleStartMin(this)
            TimePickerDialog(this, { _, hour, minute ->
                prefs.edit().putInt(AppPrefs.KEY_SCHEDULE_START_MIN, hour * 60 + minute).apply()
                updateScheduleButtonsText()
                ScheduleManager.rescheduleNightlySchedule(this)
            }, cur / 60, cur % 60, true).show()
        }

        btnScheduleEnd.setOnClickListener {
            val cur = AppPrefs.getScheduleEndMin(this)
            TimePickerDialog(this, { _, hour, minute ->
                prefs.edit().putInt(AppPrefs.KEY_SCHEDULE_END_MIN, hour * 60 + minute).apply()
                updateScheduleButtonsText()
                ScheduleManager.rescheduleNightlySchedule(this)
            }, cur / 60, cur % 60, true).show()
        }

        toggleScheduleDays.addOnButtonCheckedListener { _, _, _ ->
            if (suppressControlSync) return@addOnButtonCheckedListener
            val checkedIds = toggleScheduleDays.checkedButtonIds
            val days = checkedIds.mapNotNull { dayButtonsMap[it] }.toSet()
            AppPrefs.setScheduleDays(this, days)
            ScheduleManager.rescheduleNightlySchedule(this)
        }

        switchCallEnabled.setOnCheckedChangeListener { _, isChecked ->
            if (suppressControlSync) return@setOnCheckedChangeListener
            markProfileCustom()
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
            if (suppressControlSync) return@setOnCheckedChangeListener
            markProfileCustom()
            prefs.edit().putBoolean(AppPrefs.KEY_CALL_SAVED_CONTACTS, isChecked).apply()
            if (isChecked && !switchCallStarred.isChecked) {
                switchCallStarred.isChecked = true
            }
            requestMissingPermissionsIfNeeded()
            updateStatusUi()
        }

        switchRepeatBypass.setOnCheckedChangeListener { _, isChecked ->
            if (suppressControlSync) return@setOnCheckedChangeListener
            markProfileCustom()
            prefs.edit().putBoolean(AppPrefs.KEY_REPEAT_BYPASS_ENABLED, isChecked).apply()
            layoutRepeatWindow.visibility = if (isChecked) View.VISIBLE else View.GONE
        }

        toggleRepeatWindow.addOnButtonCheckedListener { _, checkedId, isChecked ->
            if (suppressControlSync || !isChecked) return@addOnButtonCheckedListener
            val min = when (checkedId) {
                R.id.btnRepeat3 -> 3
                R.id.btnRepeat10 -> 10
                else -> 5
            }
            prefs.edit().putInt(AppPrefs.KEY_REPEAT_WINDOW_MIN, min).apply()
        }

        findViewById<Button>(R.id.btnManageExceptions).setOnClickListener {
            showExceptionsChoiceDialog()
        }

        findViewById<Button>(R.id.btnBlockedPrefixes).setOnClickListener {
            showPrefixListEditorDialog(isAllowed = false)
        }

        findViewById<Button>(R.id.btnAllowedPrefixes).setOnClickListener {
            showPrefixListEditorDialog(isAllowed = true)
        }

        switchAutoVolume.setOnCheckedChangeListener { _, isChecked ->
            if (suppressControlSync) return@setOnCheckedChangeListener
            markProfileCustom()
            prefs.edit().putBoolean(AppPrefs.KEY_AUTO_RING_VOLUME, isChecked).apply()
            layoutVolumeSliders.visibility = if (isChecked) View.VISIBLE else View.GONE
            if (isChecked && !DndUtils.hasDndPolicyAccess(this)) {
                Toast.makeText(
                    this,
                    tr(
                        "برای تغییر خودکار صدای زنگ گوشی، مجوز تغییر DND لازم است",
                        "DND permission is required to auto-adjust ring volume"
                    ),
                    Toast.LENGTH_LONG
                ).show()
            }
        }

        seekSleepVolume.setOnSeekBarChangeListener(object : SeekBar.OnSeekBarChangeListener {
            override fun onProgressChanged(seekBar: SeekBar?, progress: Int, fromUser: Boolean) {
                val pct = (progress + 10).coerceIn(10, 100)
                tvSleepVolumeValue.text = "\${pct}%"
                if (fromUser) {
                    markProfileCustom()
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
                    markProfileCustom()
                    prefs.edit().putInt(AppPrefs.KEY_AWAKE_VOLUME_PERCENT, pct).apply()
                }
            }

            override fun onStartTrackingTouch(seekBar: SeekBar?) {}
            override fun onStopTrackingTouch(seekBar: SeekBar?) {}
        })

        switchFadeIn.setOnCheckedChangeListener { _, isChecked ->
            if (suppressControlSync) return@setOnCheckedChangeListener
            markProfileCustom()
            prefs.edit().putBoolean(AppPrefs.KEY_FADE_IN_ENABLED, isChecked).apply()
        }

        seekAlarmDuration.setOnSeekBarChangeListener(object : SeekBar.OnSeekBarChangeListener {
            override fun onProgressChanged(seekBar: SeekBar?, progress: Int, fromUser: Boolean) {
                val sec = (10 + progress * 5).coerceIn(10, 120)
                tvAlarmDurationValue.text = getString(R.string.seconds_unit, sec)
                if (fromUser) {
                    markProfileCustom()
                    prefs.edit().putInt(AppPrefs.KEY_ALARM_DURATION_SEC, sec).apply()
                }
            }

            override fun onStartTrackingTouch(seekBar: SeekBar?) {}
            override fun onStopTrackingTouch(seekBar: SeekBar?) {}
        })

        switchWakeScreen.setOnCheckedChangeListener { _, isChecked ->
            if (suppressControlSync) return@setOnCheckedChangeListener
            markProfileCustom()
            prefs.edit().putBoolean(AppPrefs.KEY_WAKE_SCREEN, isChecked).apply()
        }
        switchVibrate.setOnCheckedChangeListener { _, isChecked ->
            if (suppressControlSync) return@setOnCheckedChangeListener
            markProfileCustom()
            prefs.edit().putBoolean(AppPrefs.KEY_ALERT_VIBRATE, isChecked).apply()
        }
        switchHardwareDismiss.setOnCheckedChangeListener { _, isChecked ->
            if (suppressControlSync) return@setOnCheckedChangeListener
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
            Toast.makeText(this, tr("صدای پیش‌فرض بازیابی شد", "Default alarm restored"), Toast.LENGTH_SHORT).show()
            updateStatusUi()
        }

        findViewById<Button>(R.id.btnTestAlert).setOnClickListener {
            CallAlertService.triggerAlert(this, tr("تست آلارم DND Plus", "DND Plus Alarm Test"))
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

    private fun markProfileCustom() {
        AppPrefs.setProfileCustom(this)
        suppressControlSync = true
        toggleProfile.clearChecked()
        suppressControlSync = false
        updateProfileDesc()
    }

    private fun updateProfileDesc() {
        val res = when (AppPrefs.getActiveProfile(this)) {
            AppPrefs.PROFILE_NIGHT -> R.string.profile_desc_night
            AppPrefs.PROFILE_NAP -> R.string.profile_desc_nap
            AppPrefs.PROFILE_MEETING -> R.string.profile_desc_meeting
            else -> R.string.profile_desc_custom
        }
        tvProfileDesc.setText(res)
    }

    private fun bindPrefSwitch(
        switchView: SwitchMaterial,
        prefKey: String,
        checkContacts: Boolean
    ) {
        switchView.setOnCheckedChangeListener { _, isChecked ->
            if (suppressControlSync) return@setOnCheckedChangeListener
            markProfileCustom()
            AppPrefs.prefs(this).edit().putBoolean(prefKey, isChecked).apply()
            if (checkContacts) {
                requestMissingPermissionsIfNeeded()
            }
            updateStatusUi()
        }
    }

    private fun updateDndScopeDescription(scope: String) {
        tvDndScopeDesc.text = when (scope) {
            AppPrefs.DND_SCOPE_PRIORITY_ALARMS -> getString(R.string.dnd_desc_priority)
            AppPrefs.DND_SCOPE_ALWAYS -> getString(R.string.dnd_desc_always)
            else -> getString(R.string.dnd_desc_any)
        }
    }

    private fun updateScheduleButtonsText() {
        val start = AppPrefs.getScheduleStartMin(this)
        val end = AppPrefs.getScheduleEndMin(this)
        val startStr = String.format(Locale.US, "%02d:%02d", start / 60, start % 60)
        val endStr = String.format(Locale.US, "%02d:%02d", end / 60, end % 60)
        btnScheduleStart.text = getString(R.string.schedule_start_label, startStr)
        btnScheduleEnd.text = getString(R.string.schedule_end_label, endStr)
    }

    private fun showExceptionsChoiceDialog() {
        val options = arrayOf(
            tr("لیست VIP (همیشه آلارم و روشن شدن صفحه)", "VIP Whitelist (Always alarm & wake)"),
            tr("لیست مسدود (همیشه بی‌صدا و نادیده گرفتن)", "Muted Blocklist (Always silent)")
        )
        AlertDialog.Builder(this)
            .setTitle(getString(R.string.exceptions_btn))
            .setItems(options) { _, which ->
                showNumberListEditorDialog(isVip = (which == 0))
            }
            .show()
    }

    private fun showNumberListEditorDialog(isVip: Boolean) {
        val current = if (isVip) AppPrefs.getVipNumbers(this) else AppPrefs.getMutedNumbers(this)
        val title = if (isVip) {
            tr("شماره‌های VIP (همیشه آلارم)", "VIP Numbers (Always Alarm)")
        } else {
            tr("شماره‌های مسدود (همیشه بی‌صدا)", "Muted Numbers (Always Silent)")
        }

        if (current.isEmpty()) {
            showAddNumberDialog(isVip)
            return
        }

        val displayItems = current.map { "✕  $it" }.toTypedArray()
        AlertDialog.Builder(this)
            .setTitle(title)
            .setItems(displayItems) { _, idx ->
                val updated = current.toMutableList().apply { removeAt(idx) }
                if (isVip) AppPrefs.setVipNumbers(this, updated) else AppPrefs.setMutedNumbers(this, updated)
                updateStatusUi()
                showNumberListEditorDialog(isVip)
            }
            .setPositiveButton(tr("افزودن شماره", "Add Number")) { _, _ ->
                showAddNumberDialog(isVip)
            }
            .setNegativeButton(tr("بستن", "Close"), null)
            .show()
    }

    private fun showAddNumberDialog(isVip: Boolean) {
        val input = EditText(this).apply {
            inputType = InputType.TYPE_CLASS_PHONE
            hint = tr("مثلاً 09123456789 یا پیش‌شماره 02188", "e.g. +98912... or prefix 02188")
        }
        val title = if (isVip) {
            tr("افزودن شماره VIP", "Add VIP Number / Prefix")
        } else {
            tr("افزودن شماره مسدود", "Add Muted Number / Prefix")
        }

        AlertDialog.Builder(this)
            .setTitle(title)
            .setMessage(
                tr(
                    "می‌توانید شماره کامل یا ابتدای پیش‌شماره را وارد کنید.",
                    "Enter a full phone number or starting prefix."
                )
            )
            .setView(input)
            .setPositiveButton(tr("ذخیره", "Save")) { _, _ ->
                val raw = input.text.toString().trim()
                val normalized = ContactUtils.normalizePhoneForMatch(raw)
                if (normalized.length < 3) {
                    Toast.makeText(
                        this,
                        tr("حداقل ۳ رقم وارد کنید", "Enter at least 3 digits"),
                        Toast.LENGTH_SHORT
                    ).show()
                } else {
                    val list = (if (isVip) AppPrefs.getVipNumbers(this) else AppPrefs.getMutedNumbers(this))
                        .toMutableList()
                    list.add(raw)
                    if (isVip) AppPrefs.setVipNumbers(this, list) else AppPrefs.setMutedNumbers(this, list)
                    updateStatusUi()
                }
            }
            .setNegativeButton(tr("لغو", "Cancel"), null)
            .show()
    }

    private fun showPrefixListEditorDialog(isAllowed: Boolean) {
        val current = if (isAllowed) AppPrefs.getAllowedPrefixes(this) else AppPrefs.getBlockedPrefixes(this)
        val title = if (isAllowed) {
            tr("پیش‌شماره‌های مجاز (همیشه آلارم)", "Allowed Prefixes (Always Alarm)")
        } else {
            tr("پیش‌شماره‌های غیرمجاز (همیشه بی‌صدا)", "Blocked Prefixes (Always Silent)")
        }

        if (current.isEmpty()) {
            showAddPrefixDialog(isAllowed)
            return
        }

        val displayItems = current.map { "✕  $it" }.toTypedArray()
        val builder = AlertDialog.Builder(this)
            .setTitle(title)
            .setItems(displayItems) { _, idx ->
                val updated = current.toMutableList().apply { removeAt(idx) }
                if (isAllowed) AppPrefs.setAllowedPrefixes(this, updated) else AppPrefs.setBlockedPrefixes(this, updated)
                updateStatusUi()
                showPrefixListEditorDialog(isAllowed)
            }
            .setPositiveButton(tr("افزودن پیش‌شماره", "Add Prefix")) { _, _ ->
                showAddPrefixDialog(isAllowed)
            }
            .setNegativeButton(tr("بستن", "Close"), null)

        val has0942 = current.any { ContactUtils.normalizePrefixForMatch(it) == "0942" }
        if (!isAllowed && !has0942) {
            builder.setNeutralButton(tr("افزودن ۰۹۴۲", "Add 0942")) { _, _ ->
                val updated = current.toMutableList().apply { add("0942") }
                AppPrefs.setBlockedPrefixes(this, updated)
                updateStatusUi()
                showPrefixListEditorDialog(isAllowed = false)
            }
        }
        builder.show()
    }

    private fun showAddPrefixDialog(isAllowed: Boolean) {
        val input = EditText(this).apply {
            inputType = InputType.TYPE_CLASS_PHONE
            hint = tr("مثلاً 0942 یا 02188 یا +44 یا 9000", "e.g. 0942, 02188, +44, or 9000")
        }
        val title = if (isAllowed) {
            tr("افزودن پیش‌شماره مجاز", "Add Allowed Prefix")
        } else {
            tr("افزودن پیش‌شماره غیرمجاز", "Add Blocked Prefix")
        }
        val msg = if (isAllowed) {
            tr(
                "تماس‌هایی که با این پیش‌شماره شروع می‌شوند همیشه آلارم می‌زنند (حتی اگر دسته تماس خاموش باشد).",
                "Calls starting with this prefix will always alert (unless blocked by a more specific rule)."
            )
        } else {
            tr(
                "تماس‌هایی که با این پیش‌شماره شروع می‌شوند (مثل تبلیغاتی 0942) همیشه بی‌صدا می‌مانند و تماس تکراری هم آلارم نمی‌زند.",
                "Calls starting with this prefix (e.g. ad prefix 0942) stay silent and bypass repeat caller alerts."
            )
        }

        val builder = AlertDialog.Builder(this)
            .setTitle(title)
            .setMessage(msg)
            .setView(input)
            .setPositiveButton(tr("ذخیره", "Save")) { _, _ ->
                val raw = input.text.toString().trim()
                val normalized = ContactUtils.normalizePrefixForMatch(raw)
                if (normalized.length < 2) {
                    Toast.makeText(
                        this,
                        tr("حداقل ۲ رقم وارد کنید", "Enter at least 2 digits"),
                        Toast.LENGTH_SHORT
                    ).show()
                } else {
                    val existing = if (isAllowed) AppPrefs.getAllowedPrefixes(this) else AppPrefs.getBlockedPrefixes(this)
                    val alreadyExists = existing.any { ContactUtils.normalizePrefixForMatch(it) == normalized }
                    if (!alreadyExists) {
                        val updated = existing.toMutableList().apply { add(normalized) }
                        if (isAllowed) AppPrefs.setAllowedPrefixes(this, updated) else AppPrefs.setBlockedPrefixes(this, updated)
                    }
                    updateStatusUi()
                }
            }
            .setNegativeButton(tr("لغو", "Cancel"), null)

        val currentBlocked = AppPrefs.getBlockedPrefixes(this)
        if (!isAllowed && currentBlocked.none { ContactUtils.normalizePrefixForMatch(it) == "0942" }) {
            builder.setNeutralButton(tr("افزودن ۰۹۴۲", "Add 0942")) { _, _ ->
                val updated = currentBlocked.toMutableList().apply { add("0942") }
                AppPrefs.setBlockedPrefixes(this, updated)
                updateStatusUi()
            }
        }
        builder.show()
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
            putExtra(RingtoneManager.EXTRA_RINGTONE_TITLE, tr("انتخاب زنگ هشدار", "Choose Alarm Sound"))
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
                            tr("دکمه DND Plus به نوار بالا اضافه شد", "DND Plus tile added to Quick Settings")
                        StatusBarManager.TILE_ADD_REQUEST_RESULT_TILE_ALREADY_ADDED ->
                            tr("این دکمه از قبل در نوار بالا وجود دارد", "Tile is already in Quick Settings")
                        else ->
                            tr(
                                "می‌توانید از دکمه Edit در نوار بالای گوشی آن را اضافه کنید",
                                "Tap Edit in Quick Settings to drag the DND Plus tile up"
                            )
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
            .setTitle(tr("افزودن دکمه به نوار بالای گوشی", "Add Quick Settings Tile"))
            .setMessage(
                tr(
                    "۱. منوی بالای گوشی (کنار Wi-Fi و DND) را پایین بکشید.\\n" +
                        "۲. آیکون ویرایش (مداد / Edit) را بزنید.\\n" +
                        "۳. آیکون «DND Plus» را از پایین به بالا بکشید.",
                    "1. Swipe down Quick Settings (near Wi-Fi and DND).\\n" +
                        "2. Tap the Edit (pencil) icon.\\n" +
                        "3. Drag \\"DND Plus\\" into active tiles."
                )
            )
            .setPositiveButton(tr("متوجه شدم", "Got it"), null)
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
            Manifest.permission.READ_PHONE_STATE -> tr("وضعیت تماس", "Phone State")
            Manifest.permission.READ_CALL_LOG -> tr("گزارش تماس", "Call Log")
            Manifest.permission.READ_CONTACTS -> tr("مخاطبین", "Contacts")
            Manifest.permission.POST_NOTIFICATIONS -> tr("نمایش اعلان", "Notifications")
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
                Toast.makeText(
                    this,
                    tr("همه دسترسی‌های مورد نیاز فعال هستند", "All required permissions are granted"),
                    Toast.LENGTH_SHORT
                ).show()
            }
        } else {
            permissionLauncher.launch(missing.toTypedArray())
        }
    }

    private fun updateThemeButtonLabel() {
        val res = when (AppPrefs.getThemeMode(this)) {
            AppPrefs.THEME_DARK -> R.string.theme_dark
            AppPrefs.THEME_LIGHT -> R.string.theme_light
            else -> R.string.theme_system
        }
        btnThemeToggle.setText(res)
    }

    private fun updateStatusUi() {
        updateThemeButtonLabel()
        btnLangToggle.text = getString(R.string.lang_label)

        val prefs = AppPrefs.prefs(this)
        val enabled = AppPrefs.isEnabled(this)
        val isDnd = DndUtils.isDndEnabled(this)

        tvDndBadge.text = if (isDnd) getString(R.string.dnd_active_badge) else getString(R.string.dnd_normal_badge)
        tvDndBadge.setBackgroundColor(
            ContextCompat.getColor(this, if (isDnd) R.color.accent_teal_bg else R.color.badge_neutral_bg)
        )
        tvDndBadge.setTextColor(
            ContextCompat.getColor(this, if (isDnd) R.color.accent_teal else R.color.badge_neutral_text)
        )

        if (enabled) {
            tvServiceTitle.text = getString(R.string.service_active_title)
            tvServiceSub.text = buildActiveSummary()
        } else {
            tvServiceTitle.text = getString(R.string.service_inactive_title)
            tvServiceSub.text = getString(R.string.service_inactive_sub)
        }

        // Sleep timer UI
        val timerEnd = AppPrefs.getSleepTimerEndMs(this)
        val remainingMs = timerEnd - System.currentTimeMillis()
        if (remainingMs > 0L) {
            val mins = ceil(remainingMs / 60_000.0).toInt().coerceAtLeast(1)
            tvTimerStatus.visibility = View.VISIBLE
            tvTimerStatus.text = getString(R.string.timer_remaining, mins)
        } else {
            if (timerEnd > 0L) AppPrefs.setSleepTimerEndMs(this, 0L)
            tvTimerStatus.visibility = View.GONE
            suppressControlSync = true
            toggleSleepTimer.check(R.id.btnTimerOff)
            suppressControlSync = false
        }

        // VIP / Muted counts
        val vipCount = AppPrefs.getVipNumbers(this).size
        val mutedCount = AppPrefs.getMutedNumbers(this).size
        tvExceptionsSummary.text = getString(R.string.exceptions_summary, vipCount, mutedCount)

        // Allowed / Blocked prefix counts
        val allowedPrefixes = AppPrefs.getAllowedPrefixes(this)
        val blockedPrefixes = AppPrefs.getBlockedPrefixes(this)
        tvPrefixSummary.text = if (blockedPrefixes.isNotEmpty()) {
            val preview = blockedPrefixes.take(3).joinToString("، ")
            val suffix = if (blockedPrefixes.size > 3) "…" else ""
            getString(
                R.string.prefix_summary_with_preview,
                allowedPrefixes.size,
                blockedPrefixes.size,
                preview + suffix
            )
        } else {
            getString(R.string.prefix_summary, allowedPrefixes.size, blockedPrefixes.size)
        }

        // Permissions
        val required = AppPrefs.getRequiredRuntimePermissions(this)
        val missing = required.filter {
            ContextCompat.checkSelfPermission(this, it) != PackageManager.PERMISSION_GRANTED
        }
        val colorOk = ContextCompat.getColor(this, R.color.status_ok)
        val colorWarn = ContextCompat.getColor(this, R.color.status_warn)
        val colorErr = ContextCompat.getColor(this, R.color.status_err)
        val colorNeutral = ContextCompat.getColor(this, R.color.text_secondary)

        when {
            required.isEmpty() -> {
                tvPermRuntimeStatus.text = tr("با تنظیمات فعلی هیچ دسترسی فعالی نیاز نیست", "No runtime permissions needed right now")
                badgeRuntimePerms.text = tr("بدون نیاز", "None")
                badgeRuntimePerms.setTextColor(colorNeutral)
            }
            missing.isEmpty() -> {
                val activeList = required.joinToString(tr("، ", ", ")) { permissionDisplayName(it) }
                tvPermRuntimeStatus.text = tr("تایید شده: $activeList", "Granted: $activeList")
                badgeRuntimePerms.text = tr("فعال", "Active")
                badgeRuntimePerms.setTextColor(colorOk)
            }
            else -> {
                val missingList = missing.joinToString(tr("، ", ", ")) { permissionDisplayName(it) }
                tvPermRuntimeStatus.text = tr("نیاز به تایید: $missingList", "Required: $missingList")
                badgeRuntimePerms.text = tr("درخواست مجوز", "Grant")
                badgeRuntimePerms.setTextColor(colorErr)
            }
        }

        if (DndUtils.hasDndPolicyAccess(this)) {
            tvPermDndPolicyStatus.text = tr("تغییر خودکار DND و صدای زنگ فعال است", "Automatic DND & volume control enabled")
            badgeDndPolicyPerm.text = tr("فعال", "Active")
            badgeDndPolicyPerm.setTextColor(colorOk)
        } else {
            tvPermDndPolicyStatus.text = getString(R.string.dnd_policy_sub)
            badgeDndPolicyPerm.text = tr("نیاز به تایید", "Grant")
            badgeDndPolicyPerm.setTextColor(colorWarn)
        }

        if (Settings.canDrawOverlays(this)) {
            tvPermOverlayStatus.text = tr("مجوز نمایش روی صفحه قفل فعال است", "Overlay above lockscreen is active")
            badgeOverlayPerm.text = tr("فعال", "Active")
            badgeOverlayPerm.setTextColor(colorOk)
        } else {
            tvPermOverlayStatus.text = getString(R.string.overlay_sub)
            badgeOverlayPerm.text = tr("غیرفعال", "Off")
            badgeOverlayPerm.setTextColor(colorWarn)
        }

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
            val nm = getSystemService(NotificationManager::class.java)
            if (nm.canUseFullScreenIntent()) {
                tvPermFullScreenStatus.text = tr("نمایش تمام‌صفحه روی صفحه قفل فعال است", "Full-screen lockscreen alert is active")
                badgeFullScreenPerm.text = tr("فعال", "Active")
                badgeFullScreenPerm.setTextColor(colorOk)
            } else {
                tvPermFullScreenStatus.text = getString(R.string.fullscreen_sub)
                badgeFullScreenPerm.text = tr("غیرفعال", "Off")
                badgeFullScreenPerm.setTextColor(colorWarn)
            }
        }

        val soundName = prefs.getString(AppPrefs.KEY_SOUND_NAME, null)
        val soundUri = prefs.getString(AppPrefs.KEY_SOUND_URI, null)
        tvSoundPath.text = when {
            !soundName.isNullOrBlank() -> getString(R.string.sound_selected, soundName)
            !soundUri.isNullOrBlank() -> getString(R.string.sound_custom_unnamed)
            else -> getString(R.string.sound_default)
        }

        val logText = CallLogStore.readAll(this)
        tvEventLog.text = if (logText == "هنوز تماسی ثبت نشده است.") {
            getString(R.string.no_events_yet)
        } else {
            logText
        }
    }

    private fun buildActiveSummary(): String {
        val simText = when (AppPrefs.getSimFilter(this)) {
            AppPrefs.SIM_1_ONLY -> getString(R.string.sim_short_1)
            AppPrefs.SIM_2_ONLY -> getString(R.string.sim_short_2)
            else -> getString(R.string.sim_short_all)
        }
        return if (AppPrefs.isCallEnabled(this)) {
            getString(R.string.service_active_calls_on, simText)
        } else {
            getString(R.string.service_active_calls_off, simText)
        }
    }
}
`;

  const manifestXml = `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android">

    <uses-feature
        android:name="android.hardware.telephony"
        android:required="false" />

    <!-- دسترسی‌های تماس و مخاطبین (مطابق تنظیمات کاربر در برنامه درخواست می‌شوند) -->
    <uses-permission android:name="android.permission.READ_PHONE_STATE" />
    <uses-permission android:name="android.permission.READ_CALL_LOG" />
    <uses-permission android:name="android.permission.READ_CONTACTS" />

    <!-- زمان‌بندی دقیق روی اندروید ۸ تا ۱۲ بدون نیاز به مجوز خاص در اندروید ۱۳+ -->
    <uses-permission
        android:name="android.permission.SCHEDULE_EXACT_ALARM"
        android:maxSdkVersion="32" />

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
        android:theme="@style/Theme.DndPlus">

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
            android:name=".ScheduleReceiver"
            android:enabled="true"
            android:exported="false" />

        <receiver
            android:name=".BootReceiver"
            android:enabled="true"
            android:exported="true">
            <intent-filter>
                <action android:name="android.intent.action.BOOT_COMPLETED" />
                <action android:name="android.intent.action.MY_PACKAGE_REPLACED" />
                <action android:name="android.intent.action.TIME_SET" />
                <action android:name="android.intent.action.TIMEZONE_CHANGED" />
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
    android:background="@color/bg_screen"
    android:fillViewport="true">

    <LinearLayout
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:orientation="vertical"
        android:paddingHorizontal="16dp"
        android:paddingTop="16dp"
        android:paddingBottom="28dp">

        <!-- Header -->
        <LinearLayout
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:gravity="center_vertical"
            android:orientation="horizontal"
            android:paddingHorizontal="4dp"
            android:paddingBottom="12dp">

            <LinearLayout
                android:layout_width="0dp"
                android:layout_height="wrap_content"
                android:layout_weight="1"
                android:orientation="vertical">

                <TextView
                    android:layout_width="wrap_content"
                    android:layout_height="wrap_content"
                    android:text="@string/app_name"
                    android:textColor="@color/text_primary"
                    android:textSize="22sp"
                    android:textStyle="bold" />

                <TextView
                    android:layout_width="wrap_content"
                    android:layout_height="wrap_content"
                    android:layout_marginTop="2dp"
                    android:text="@string/header_subtitle"
                    android:textColor="@color/text_secondary"
                    android:textSize="11sp" />
            </LinearLayout>

            <com.google.android.material.button.MaterialButton
                android:id="@+id/btnLangToggle"
                style="@style/Widget.Material3.Button.OutlinedButton"
                android:layout_width="wrap_content"
                android:layout_height="34dp"
                android:layout_marginEnd="6dp"
                android:insetTop="0dp"
                android:insetBottom="0dp"
                android:minWidth="0dp"
                android:paddingHorizontal="10dp"
                android:text="@string/lang_label"
                android:textSize="11sp"
                app:strokeColor="@color/border_card" />

            <com.google.android.material.button.MaterialButton
                android:id="@+id/btnThemeToggle"
                style="@style/Widget.Material3.Button.OutlinedButton"
                android:layout_width="wrap_content"
                android:layout_height="34dp"
                android:layout_marginEnd="6dp"
                android:insetTop="0dp"
                android:insetBottom="0dp"
                android:minWidth="0dp"
                android:paddingHorizontal="10dp"
                android:text="@string/theme_system"
                android:textSize="11sp"
                app:strokeColor="@color/border_card" />

            <TextView
                android:id="@+id/tvDndBadge"
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:background="@color/badge_neutral_bg"
                android:paddingHorizontal="10dp"
                android:paddingVertical="5dp"
                android:text="@string/dnd_normal_badge"
                android:textColor="@color/badge_neutral_text"
                android:textSize="11sp"
                android:textStyle="bold" />
        </LinearLayout>

        <!-- Card 1: Quick Profiles -->
        <com.google.android.material.card.MaterialCardView
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            app:cardBackgroundColor="@color/bg_card"
            app:cardCornerRadius="16dp"
            app:cardElevation="0dp"
            app:strokeColor="@color/border_card"
            app:strokeWidth="1dp">

            <LinearLayout
                android:layout_width="match_parent"
                android:layout_height="wrap_content"
                android:orientation="vertical"
                android:padding="14dp">

                <TextView
                    android:layout_width="wrap_content"
                    android:layout_height="wrap_content"
                    android:text="@string/profiles_title"
                    android:textColor="@color/text_primary"
                    android:textSize="14sp"
                    android:textStyle="bold" />

                <com.google.android.material.button.MaterialButtonToggleGroup
                    android:id="@+id/toggleProfile"
                    android:layout_width="match_parent"
                    android:layout_height="wrap_content"
                    android:layout_marginTop="8dp"
                    app:selectionRequired="false"
                    app:singleSelection="true">

                    <com.google.android.material.button.MaterialButton
                        android:id="@+id/btnProfileNight"
                        style="@style/Widget.Material3.Button.OutlinedButton"
                        android:layout_width="0dp"
                        android:layout_height="wrap_content"
                        android:layout_weight="1"
                        android:paddingHorizontal="6dp"
                        android:text="@string/profile_night"
                        android:textSize="12sp" />

                    <com.google.android.material.button.MaterialButton
                        android:id="@+id/btnProfileNap"
                        style="@style/Widget.Material3.Button.OutlinedButton"
                        android:layout_width="0dp"
                        android:layout_height="wrap_content"
                        android:layout_weight="1"
                        android:paddingHorizontal="6dp"
                        android:text="@string/profile_nap"
                        android:textSize="12sp" />

                    <com.google.android.material.button.MaterialButton
                        android:id="@+id/btnProfileMeeting"
                        style="@style/Widget.Material3.Button.OutlinedButton"
                        android:layout_width="0dp"
                        android:layout_height="wrap_content"
                        android:layout_weight="1"
                        android:paddingHorizontal="6dp"
                        android:text="@string/profile_meeting"
                        android:textSize="12sp" />
                </com.google.android.material.button.MaterialButtonToggleGroup>

                <TextView
                    android:id="@+id/tvProfileDesc"
                    android:layout_width="match_parent"
                    android:layout_height="wrap_content"
                    android:layout_marginTop="4dp"
                    android:text="@string/profile_desc_night"
                    android:textColor="@color/text_secondary"
                    android:textSize="11sp" />
            </LinearLayout>
        </com.google.android.material.card.MaterialCardView>

        <!-- Card 2: Master Control, SIM, DND Scope, Sleep Timer & Nightly Schedule -->
        <com.google.android.material.card.MaterialCardView
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_marginTop="12dp"
            app:cardBackgroundColor="@color/bg_card"
            app:cardCornerRadius="16dp"
            app:cardElevation="0dp"
            app:strokeColor="@color/border_card"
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
                            android:text="@string/service_inactive_title"
                            android:textColor="@color/text_primary"
                            android:textSize="15sp"
                            android:textStyle="bold" />

                        <TextView
                            android:id="@+id/tvServiceSub"
                            android:layout_width="wrap_content"
                            android:layout_height="wrap_content"
                            android:layout_marginTop="2dp"
                            android:text="@string/service_inactive_sub"
                            android:textColor="@color/text_secondary"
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
                    android:background="@color/divider_color" />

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
                            android:text="@string/sync_dnd_title"
                            android:textColor="@color/text_primary"
                            android:textSize="14sp" />

                        <TextView
                            android:layout_width="wrap_content"
                            android:layout_height="wrap_content"
                            android:layout_marginTop="2dp"
                            android:text="@string/sync_dnd_sub"
                            android:textColor="@color/text_secondary"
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
                    android:background="@color/divider_color" />

                <TextView
                    android:layout_width="wrap_content"
                    android:layout_height="wrap_content"
                    android:text="@string/sim_filter_title"
                    android:textColor="@color/text_primary"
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
                        android:text="@string/sim_all"
                        android:textSize="12sp" />

                    <com.google.android.material.button.MaterialButton
                        android:id="@+id/btnSim1"
                        style="@style/Widget.Material3.Button.OutlinedButton"
                        android:layout_width="0dp"
                        android:layout_height="wrap_content"
                        android:layout_weight="1"
                        android:paddingHorizontal="6dp"
                        android:text="@string/sim_1"
                        android:textSize="12sp" />

                    <com.google.android.material.button.MaterialButton
                        android:id="@+id/btnSim2"
                        style="@style/Widget.Material3.Button.OutlinedButton"
                        android:layout_width="0dp"
                        android:layout_height="wrap_content"
                        android:layout_weight="1"
                        android:paddingHorizontal="6dp"
                        android:text="@string/sim_2"
                        android:textSize="12sp" />
                </com.google.android.material.button.MaterialButtonToggleGroup>

                <TextView
                    android:layout_width="wrap_content"
                    android:layout_height="wrap_content"
                    android:layout_marginTop="12dp"
                    android:text="@string/dnd_scope_title"
                    android:textColor="@color/text_primary"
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
                        android:paddingHorizontal="4dp"
                        android:text="@string/dnd_scope_any"
                        android:textSize="11sp" />

                    <com.google.android.material.button.MaterialButton
                        android:id="@+id/btnDndPriority"
                        style="@style/Widget.Material3.Button.OutlinedButton"
                        android:layout_width="0dp"
                        android:layout_height="wrap_content"
                        android:layout_weight="1"
                        android:paddingHorizontal="4dp"
                        android:text="@string/dnd_scope_priority"
                        android:textSize="11sp" />

                    <com.google.android.material.button.MaterialButton
                        android:id="@+id/btnDndAlways"
                        style="@style/Widget.Material3.Button.OutlinedButton"
                        android:layout_width="0dp"
                        android:layout_height="wrap_content"
                        android:layout_weight="1"
                        android:paddingHorizontal="4dp"
                        android:text="@string/dnd_scope_always"
                        android:textSize="11sp" />
                </com.google.android.material.button.MaterialButtonToggleGroup>

                <TextView
                    android:id="@+id/tvDndScopeDesc"
                    android:layout_width="match_parent"
                    android:layout_height="wrap_content"
                    android:layout_marginTop="4dp"
                    android:text="@string/dnd_desc_any"
                    android:textColor="@color/text_secondary"
                    android:textSize="11sp" />

                <View
                    android:layout_width="match_parent"
                    android:layout_height="1dp"
                    android:layout_marginVertical="12dp"
                    android:background="@color/divider_color" />

                <!-- Quick Sleep Timer -->
                <LinearLayout
                    android:layout_width="match_parent"
                    android:layout_height="wrap_content"
                    android:gravity="center_vertical"
                    android:orientation="horizontal">

                    <TextView
                        android:layout_width="0dp"
                        android:layout_height="wrap_content"
                        android:layout_weight="1"
                        android:text="@string/sleep_timer_title"
                        android:textColor="@color/text_primary"
                        android:textSize="13sp"
                        android:textStyle="bold" />

                    <TextView
                        android:id="@+id/tvTimerStatus"
                        android:layout_width="wrap_content"
                        android:layout_height="wrap_content"
                        android:textColor="@color/accent_teal"
                        android:textSize="11sp"
                        android:textStyle="bold"
                        android:visibility="gone" />
                </LinearLayout>

                <com.google.android.material.button.MaterialButtonToggleGroup
                    android:id="@+id/toggleSleepTimer"
                    android:layout_width="match_parent"
                    android:layout_height="wrap_content"
                    android:layout_marginTop="8dp"
                    app:selectionRequired="true"
                    app:singleSelection="true">

                    <com.google.android.material.button.MaterialButton
                        android:id="@+id/btnTimerOff"
                        style="@style/Widget.Material3.Button.OutlinedButton"
                        android:layout_width="0dp"
                        android:layout_height="wrap_content"
                        android:layout_weight="1"
                        android:paddingHorizontal="4dp"
                        android:text="@string/timer_off"
                        android:textSize="11sp" />

                    <com.google.android.material.button.MaterialButton
                        android:id="@+id/btnTimer30"
                        style="@style/Widget.Material3.Button.OutlinedButton"
                        android:layout_width="0dp"
                        android:layout_height="wrap_content"
                        android:layout_weight="1"
                        android:paddingHorizontal="4dp"
                        android:text="@string/timer_30m"
                        android:textSize="11sp" />

                    <com.google.android.material.button.MaterialButton
                        android:id="@+id/btnTimer60"
                        style="@style/Widget.Material3.Button.OutlinedButton"
                        android:layout_width="0dp"
                        android:layout_height="wrap_content"
                        android:layout_weight="1"
                        android:paddingHorizontal="4dp"
                        android:text="@string/timer_1h"
                        android:textSize="11sp" />

                    <com.google.android.material.button.MaterialButton
                        android:id="@+id/btnTimer120"
                        style="@style/Widget.Material3.Button.OutlinedButton"
                        android:layout_width="0dp"
                        android:layout_height="wrap_content"
                        android:layout_weight="1"
                        android:paddingHorizontal="4dp"
                        android:text="@string/timer_2h"
                        android:textSize="11sp" />
                </com.google.android.material.button.MaterialButtonToggleGroup>

                <View
                    android:layout_width="match_parent"
                    android:layout_height="1dp"
                    android:layout_marginVertical="12dp"
                    android:background="@color/divider_color" />

                <!-- Nightly Auto Schedule -->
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
                            android:text="@string/schedule_title"
                            android:textColor="@color/text_primary"
                            android:textSize="14sp" />

                        <TextView
                            android:layout_width="wrap_content"
                            android:layout_height="wrap_content"
                            android:layout_marginTop="2dp"
                            android:text="@string/schedule_sub"
                            android:textColor="@color/text_secondary"
                            android:textSize="11sp" />
                    </LinearLayout>

                    <com.google.android.material.switchmaterial.SwitchMaterial
                        android:id="@+id/switchScheduleEnabled"
                        android:layout_width="wrap_content"
                        android:layout_height="wrap_content" />
                </LinearLayout>

                <LinearLayout
                    android:id="@+id/layoutScheduleOptions"
                    android:layout_width="match_parent"
                    android:layout_height="wrap_content"
                    android:layout_marginTop="10dp"
                    android:background="@color/bg_subpanel"
                    android:orientation="vertical"
                    android:padding="10dp"
                    android:visibility="gone">

                    <LinearLayout
                        android:layout_width="match_parent"
                        android:layout_height="wrap_content"
                        android:orientation="horizontal">

                        <com.google.android.material.button.MaterialButton
                            android:id="@+id/btnScheduleStart"
                            style="@style/Widget.Material3.Button.OutlinedButton"
                            android:layout_width="0dp"
                            android:layout_height="wrap_content"
                            android:layout_marginEnd="6dp"
                            android:layout_weight="1"
                            android:textSize="12sp" />

                        <com.google.android.material.button.MaterialButton
                            android:id="@+id/btnScheduleEnd"
                            style="@style/Widget.Material3.Button.OutlinedButton"
                            android:layout_width="0dp"
                            android:layout_height="wrap_content"
                            android:layout_weight="1"
                            android:textSize="12sp" />
                    </LinearLayout>

                    <com.google.android.material.button.MaterialButtonToggleGroup
                        android:id="@+id/toggleScheduleDays"
                        android:layout_width="match_parent"
                        android:layout_height="wrap_content"
                        android:layout_marginTop="8dp"
                        app:singleSelection="false">

                        <com.google.android.material.button.MaterialButton
                            android:id="@+id/btnDaySat"
                            style="@style/Widget.Material3.Button.OutlinedButton"
                            android:layout_width="0dp"
                            android:layout_height="36dp"
                            android:layout_weight="1"
                            android:insetTop="0dp"
                            android:insetBottom="0dp"
                            android:minWidth="0dp"
                            android:paddingHorizontal="2dp"
                            android:text="@string/day_sat"
                            android:textSize="11sp" />

                        <com.google.android.material.button.MaterialButton
                            android:id="@+id/btnDaySun"
                            style="@style/Widget.Material3.Button.OutlinedButton"
                            android:layout_width="0dp"
                            android:layout_height="36dp"
                            android:layout_weight="1"
                            android:insetTop="0dp"
                            android:insetBottom="0dp"
                            android:minWidth="0dp"
                            android:paddingHorizontal="2dp"
                            android:text="@string/day_sun"
                            android:textSize="11sp" />

                        <com.google.android.material.button.MaterialButton
                            android:id="@+id/btnDayMon"
                            style="@style/Widget.Material3.Button.OutlinedButton"
                            android:layout_width="0dp"
                            android:layout_height="36dp"
                            android:layout_weight="1"
                            android:insetTop="0dp"
                            android:insetBottom="0dp"
                            android:minWidth="0dp"
                            android:paddingHorizontal="2dp"
                            android:text="@string/day_mon"
                            android:textSize="11sp" />

                        <com.google.android.material.button.MaterialButton
                            android:id="@+id/btnDayTue"
                            style="@style/Widget.Material3.Button.OutlinedButton"
                            android:layout_width="0dp"
                            android:layout_height="36dp"
                            android:layout_weight="1"
                            android:insetTop="0dp"
                            android:insetBottom="0dp"
                            android:minWidth="0dp"
                            android:paddingHorizontal="2dp"
                            android:text="@string/day_tue"
                            android:textSize="11sp" />

                        <com.google.android.material.button.MaterialButton
                            android:id="@+id/btnDayWed"
                            style="@style/Widget.Material3.Button.OutlinedButton"
                            android:layout_width="0dp"
                            android:layout_height="36dp"
                            android:layout_weight="1"
                            android:insetTop="0dp"
                            android:insetBottom="0dp"
                            android:minWidth="0dp"
                            android:paddingHorizontal="2dp"
                            android:text="@string/day_wed"
                            android:textSize="11sp" />

                        <com.google.android.material.button.MaterialButton
                            android:id="@+id/btnDayThu"
                            style="@style/Widget.Material3.Button.OutlinedButton"
                            android:layout_width="0dp"
                            android:layout_height="36dp"
                            android:layout_weight="1"
                            android:insetTop="0dp"
                            android:insetBottom="0dp"
                            android:minWidth="0dp"
                            android:paddingHorizontal="2dp"
                            android:text="@string/day_thu"
                            android:textSize="11sp" />

                        <com.google.android.material.button.MaterialButton
                            android:id="@+id/btnDayFri"
                            style="@style/Widget.Material3.Button.OutlinedButton"
                            android:layout_width="0dp"
                            android:layout_height="36dp"
                            android:layout_weight="1"
                            android:insetTop="0dp"
                            android:insetBottom="0dp"
                            android:minWidth="0dp"
                            android:paddingHorizontal="2dp"
                            android:text="@string/day_fri"
                            android:textSize="11sp" />
                    </com.google.android.material.button.MaterialButtonToggleGroup>
                </LinearLayout>

                <Button
                    android:id="@+id/btnAddQuickTile"
                    style="@style/Widget.Material3.Button.TonalButton"
                    android:layout_width="match_parent"
                    android:layout_height="wrap_content"
                    android:layout_marginTop="12dp"
                    android:text="@string/add_quick_tile"
                    android:textSize="13sp" />
            </LinearLayout>
        </com.google.android.material.card.MaterialCardView>

        <!-- Card 3: Call Filtering Rules, Repeat Bypass & Exceptions -->
        <com.google.android.material.card.MaterialCardView
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_marginTop="12dp"
            app:cardBackgroundColor="@color/bg_card"
            app:cardCornerRadius="16dp"
            app:cardElevation="0dp"
            app:strokeColor="@color/border_card"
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
                            android:text="@string/call_rules_title"
                            android:textColor="@color/text_primary"
                            android:textSize="15sp"
                            android:textStyle="bold" />

                        <TextView
                            android:layout_width="wrap_content"
                            android:layout_height="wrap_content"
                            android:layout_marginTop="2dp"
                            android:text="@string/call_rules_sub"
                            android:textColor="@color/text_secondary"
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
                        android:background="@color/divider_color" />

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
                                android:text="@string/call_private_title"
                                android:textColor="@color/text_primary"
                                android:textSize="13sp" />

                            <TextView
                                android:layout_width="wrap_content"
                                android:layout_height="wrap_content"
                                android:text="@string/call_private_sub"
                                android:textColor="@color/text_secondary"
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
                                android:text="@string/call_mobile_title"
                                android:textColor="@color/text_primary"
                                android:textSize="13sp" />

                            <TextView
                                android:layout_width="wrap_content"
                                android:layout_height="wrap_content"
                                android:text="@string/call_mobile_sub"
                                android:textColor="@color/text_secondary"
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
                                android:text="@string/call_landline_title"
                                android:textColor="@color/text_primary"
                                android:textSize="13sp" />

                            <TextView
                                android:layout_width="wrap_content"
                                android:layout_height="wrap_content"
                                android:text="@string/call_landline_sub"
                                android:textColor="@color/text_secondary"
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
                                android:text="@string/call_service_title"
                                android:textColor="@color/text_primary"
                                android:textSize="13sp" />

                            <TextView
                                android:layout_width="wrap_content"
                                android:layout_height="wrap_content"
                                android:text="@string/call_service_sub"
                                android:textColor="@color/text_secondary"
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
                                android:text="@string/call_starred_title"
                                android:textColor="@color/text_primary"
                                android:textSize="13sp" />

                            <TextView
                                android:layout_width="wrap_content"
                                android:layout_height="wrap_content"
                                android:text="@string/call_starred_sub"
                                android:textColor="@color/text_secondary"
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
                                android:text="@string/call_saved_title"
                                android:textColor="@color/text_primary"
                                android:textSize="13sp" />

                            <TextView
                                android:layout_width="wrap_content"
                                android:layout_height="wrap_content"
                                android:text="@string/call_saved_sub"
                                android:textColor="@color/text_secondary"
                                android:textSize="11sp" />
                        </LinearLayout>

                        <com.google.android.material.switchmaterial.SwitchMaterial
                            android:id="@+id/switchCallSaved"
                            android:layout_width="wrap_content"
                            android:layout_height="wrap_content" />
                    </LinearLayout>

                    <View
                        android:layout_width="match_parent"
                        android:layout_height="1dp"
                        android:layout_marginVertical="10dp"
                        android:background="@color/divider_color" />

                    <!-- Feature 1: Repeat Caller Bypass -->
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
                                android:text="@string/repeat_bypass_title"
                                android:textColor="@color/text_primary"
                                android:textSize="13sp"
                                android:textStyle="bold" />

                            <TextView
                                android:layout_width="wrap_content"
                                android:layout_height="wrap_content"
                                android:layout_marginTop="2dp"
                                android:text="@string/repeat_bypass_sub"
                                android:textColor="@color/text_secondary"
                                android:textSize="11sp" />
                        </LinearLayout>

                        <com.google.android.material.switchmaterial.SwitchMaterial
                            android:id="@+id/switchRepeatBypass"
                            android:layout_width="wrap_content"
                            android:layout_height="wrap_content" />
                    </LinearLayout>

                    <LinearLayout
                        android:id="@+id/layoutRepeatWindow"
                        android:layout_width="match_parent"
                        android:layout_height="wrap_content"
                        android:layout_marginTop="6dp"
                        android:gravity="center_vertical"
                        android:orientation="horizontal">

                        <TextView
                            android:layout_width="wrap_content"
                            android:layout_height="wrap_content"
                            android:layout_marginEnd="8dp"
                            android:text="@string/repeat_window_label"
                            android:textColor="@color/text_secondary"
                            android:textSize="11sp" />

                        <com.google.android.material.button.MaterialButtonToggleGroup
                            android:id="@+id/toggleRepeatWindow"
                            android:layout_width="0dp"
                            android:layout_height="wrap_content"
                            android:layout_weight="1"
                            app:selectionRequired="true"
                            app:singleSelection="true">

                            <com.google.android.material.button.MaterialButton
                                android:id="@+id/btnRepeat3"
                                style="@style/Widget.Material3.Button.OutlinedButton"
                                android:layout_width="0dp"
                                android:layout_height="36dp"
                                android:layout_weight="1"
                                android:insetTop="0dp"
                                android:insetBottom="0dp"
                                android:paddingHorizontal="4dp"
                                android:text="@string/repeat_3m"
                                android:textSize="11sp" />

                            <com.google.android.material.button.MaterialButton
                                android:id="@+id/btnRepeat5"
                                style="@style/Widget.Material3.Button.OutlinedButton"
                                android:layout_width="0dp"
                                android:layout_height="36dp"
                                android:layout_weight="1"
                                android:insetTop="0dp"
                                android:insetBottom="0dp"
                                android:paddingHorizontal="4dp"
                                android:text="@string/repeat_5m"
                                android:textSize="11sp" />

                            <com.google.android.material.button.MaterialButton
                                android:id="@+id/btnRepeat10"
                                style="@style/Widget.Material3.Button.OutlinedButton"
                                android:layout_width="0dp"
                                android:layout_height="36dp"
                                android:layout_weight="1"
                                android:insetTop="0dp"
                                android:insetBottom="0dp"
                                android:paddingHorizontal="4dp"
                                android:text="@string/repeat_10m"
                                android:textSize="11sp" />
                        </com.google.android.material.button.MaterialButtonToggleGroup>
                    </LinearLayout>

                    <View
                        android:layout_width="match_parent"
                        android:layout_height="1dp"
                        android:layout_marginVertical="10dp"
                        android:background="@color/divider_color" />

                    <!-- Feature 6: VIP & Muted Exceptions -->
                    <TextView
                        android:id="@+id/tvExceptionsSummary"
                        android:layout_width="match_parent"
                        android:layout_height="wrap_content"
                        android:textColor="@color/text_secondary"
                        android:textSize="11sp" />

                    <Button
                        android:id="@+id/btnManageExceptions"
                        style="@style/Widget.Material3.Button.TonalButton"
                        android:layout_width="match_parent"
                        android:layout_height="wrap_content"
                        android:layout_marginTop="6dp"
                        android:text="@string/exceptions_btn"
                        android:textSize="12sp" />

                    <View
                        android:layout_width="match_parent"
                        android:layout_height="1dp"
                        android:layout_marginVertical="10dp"
                        android:background="@color/divider_color" />

                    <!-- Feature 7: Allowed & Blocked Prefixes (e.g. 0942 ads) -->
                    <TextView
                        android:layout_width="wrap_content"
                        android:layout_height="wrap_content"
                        android:text="@string/prefix_rules_title"
                        android:textColor="@color/text_primary"
                        android:textSize="13sp"
                        android:textStyle="bold" />

                    <TextView
                        android:layout_width="match_parent"
                        android:layout_height="wrap_content"
                        android:layout_marginTop="2dp"
                        android:text="@string/prefix_rules_sub"
                        android:textColor="@color/text_secondary"
                        android:textSize="11sp" />

                    <TextView
                        android:id="@+id/tvPrefixSummary"
                        android:layout_width="match_parent"
                        android:layout_height="wrap_content"
                        android:layout_marginTop="4dp"
                        android:textColor="@color/accent_teal"
                        android:textSize="11sp"
                        android:textStyle="bold" />

                    <LinearLayout
                        android:layout_width="match_parent"
                        android:layout_height="wrap_content"
                        android:layout_marginTop="6dp"
                        android:orientation="horizontal">

                        <Button
                            android:id="@+id/btnBlockedPrefixes"
                            style="@style/Widget.Material3.Button.OutlinedButton"
                            android:layout_width="0dp"
                            android:layout_height="wrap_content"
                            android:layout_marginEnd="6dp"
                            android:layout_weight="1"
                            android:paddingHorizontal="6dp"
                            android:text="@string/blocked_prefixes_btn"
                            android:textSize="11sp" />

                        <Button
                            android:id="@+id/btnAllowedPrefixes"
                            style="@style/Widget.Material3.Button.OutlinedButton"
                            android:layout_width="0dp"
                            android:layout_height="wrap_content"
                            android:layout_weight="1"
                            android:paddingHorizontal="6dp"
                            android:text="@string/allowed_prefixes_btn"
                            android:textSize="11sp" />
                    </LinearLayout>
                </LinearLayout>
            </LinearLayout>
        </com.google.android.material.card.MaterialCardView>

        <!-- Card 4: Alarm Sound, Volume, Fade-in & Alert Behavior -->
        <com.google.android.material.card.MaterialCardView
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_marginTop="12dp"
            app:cardBackgroundColor="@color/bg_card"
            app:cardCornerRadius="16dp"
            app:cardElevation="0dp"
            app:strokeColor="@color/border_card"
            app:strokeWidth="1dp">

            <LinearLayout
                android:layout_width="match_parent"
                android:layout_height="wrap_content"
                android:orientation="vertical"
                android:padding="16dp">

                <TextView
                    android:layout_width="wrap_content"
                    android:layout_height="wrap_content"
                    android:text="@string/audio_card_title"
                    android:textColor="@color/text_primary"
                    android:textSize="15sp"
                    android:textStyle="bold" />

                <TextView
                    android:id="@+id/tvSoundPath"
                    android:layout_width="match_parent"
                    android:layout_height="wrap_content"
                    android:layout_marginTop="4dp"
                    android:ellipsize="end"
                    android:maxLines="1"
                    android:text="@string/sound_default"
                    android:textColor="@color/text_secondary"
                    android:textSize="12sp" />

                <Button
                    android:id="@+id/btnPickRingtone"
                    style="@style/Widget.Material3.Button.TonalButton"
                    android:layout_width="match_parent"
                    android:layout_height="wrap_content"
                    android:layout_marginTop="10dp"
                    android:text="@string/pick_ringtone_btn"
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
                        android:text="@string/pick_audio_btn"
                        android:textSize="12sp" />

                    <Button
                        android:id="@+id/btnResetSound"
                        style="@style/Widget.Material3.Button.OutlinedButton"
                        android:layout_width="wrap_content"
                        android:layout_height="wrap_content"
                        android:text="@string/reset_sound_btn"
                        android:textSize="12sp" />
                </LinearLayout>

                <View
                    android:layout_width="match_parent"
                    android:layout_height="1dp"
                    android:layout_marginVertical="12dp"
                    android:background="@color/divider_color" />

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
                            android:text="@string/auto_vol_title"
                            android:textColor="@color/text_primary"
                            android:textSize="14sp" />

                        <TextView
                            android:layout_width="wrap_content"
                            android:layout_height="wrap_content"
                            android:layout_marginTop="2dp"
                            android:text="@string/auto_vol_sub"
                            android:textColor="@color/text_secondary"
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
                    android:background="@color/bg_subpanel"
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
                            android:text="@string/sleep_vol_label"
                            android:textColor="@color/text_tertiary"
                            android:textSize="12sp" />

                        <TextView
                            android:id="@+id/tvSleepVolumeValue"
                            android:layout_width="wrap_content"
                            android:layout_height="wrap_content"
                            android:text="40%"
                            android:textColor="@color/accent_teal"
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
                            android:text="@string/awake_vol_label"
                            android:textColor="@color/text_tertiary"
                            android:textSize="12sp" />

                        <TextView
                            android:id="@+id/tvAwakeVolumeValue"
                            android:layout_width="wrap_content"
                            android:layout_height="wrap_content"
                            android:text="100%"
                            android:textColor="@color/accent_teal"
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
                    android:background="@color/divider_color" />

                <!-- Feature 4: Ascending Volume Fade-in -->
                <LinearLayout
                    android:layout_width="match_parent"
                    android:layout_height="wrap_content"
                    android:gravity="center_vertical"
                    android:orientation="horizontal"
                    android:paddingBottom="8dp">

                    <LinearLayout
                        android:layout_width="0dp"
                        android:layout_height="wrap_content"
                        android:layout_weight="1"
                        android:orientation="vertical">

                        <TextView
                            android:layout_width="wrap_content"
                            android:layout_height="wrap_content"
                            android:text="@string/fade_in_title"
                            android:textColor="@color/text_primary"
                            android:textSize="13sp" />

                        <TextView
                            android:layout_width="wrap_content"
                            android:layout_height="wrap_content"
                            android:layout_marginTop="2dp"
                            android:text="@string/fade_in_sub"
                            android:textColor="@color/text_secondary"
                            android:textSize="11sp" />
                    </LinearLayout>

                    <com.google.android.material.switchmaterial.SwitchMaterial
                        android:id="@+id/switchFadeIn"
                        android:layout_width="wrap_content"
                        android:layout_height="wrap_content" />
                </LinearLayout>

                <LinearLayout
                    android:layout_width="match_parent"
                    android:layout_height="wrap_content"
                    android:gravity="center_vertical"
                    android:orientation="horizontal">

                    <TextView
                        android:layout_width="0dp"
                        android:layout_height="wrap_content"
                        android:layout_weight="1"
                        android:text="@string/alarm_duration_label"
                        android:textColor="@color/text_primary"
                        android:textSize="13sp" />

                    <TextView
                        android:id="@+id/tvAlarmDurationValue"
                        android:layout_width="wrap_content"
                        android:layout_height="wrap_content"
                        android:textColor="@color/accent_teal"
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
                        android:text="@string/wake_screen_title"
                        android:textColor="@color/text_primary"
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
                        android:text="@string/vibrate_title"
                        android:textColor="@color/text_primary"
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
                        android:text="@string/hw_dismiss_title"
                        android:textColor="@color/text_primary"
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
                        android:backgroundTint="@color/accent_teal"
                        android:text="@string/test_alert_btn"
                        android:textColor="#FFFFFF"
                        android:textSize="13sp" />

                    <Button
                        android:id="@+id/btnStopAlert"
                        style="@style/Widget.Material3.Button.OutlinedButton"
                        android:layout_width="wrap_content"
                        android:layout_height="wrap_content"
                        android:text="@string/stop_alert_btn"
                        android:textSize="13sp" />
                </LinearLayout>
            </LinearLayout>
        </com.google.android.material.card.MaterialCardView>

        <!-- Card 5: Smart Permissions & System Optimization -->
        <com.google.android.material.card.MaterialCardView
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_marginTop="12dp"
            app:cardBackgroundColor="@color/bg_card"
            app:cardCornerRadius="16dp"
            app:cardElevation="0dp"
            app:strokeColor="@color/border_card"
            app:strokeWidth="1dp">

            <LinearLayout
                android:layout_width="match_parent"
                android:layout_height="wrap_content"
                android:orientation="vertical"
                android:padding="16dp">

                <TextView
                    android:layout_width="wrap_content"
                    android:layout_height="wrap_content"
                    android:text="@string/perms_card_title"
                    android:textColor="@color/text_primary"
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
                            android:text="@string/runtime_perms_title"
                            android:textColor="@color/text_primary"
                            android:textSize="13sp" />

                        <TextView
                            android:id="@+id/tvPermRuntimeStatus"
                            android:layout_width="wrap_content"
                            android:layout_height="wrap_content"
                            android:layout_marginTop="2dp"
                            android:text="@string/checking_status"
                            android:textColor="@color/text_secondary"
                            android:textSize="11sp" />
                    </LinearLayout>

                    <TextView
                        android:id="@+id/badgeRuntimePerms"
                        android:layout_width="wrap_content"
                        android:layout_height="wrap_content"
                        android:textColor="@color/status_ok"
                        android:textSize="12sp"
                        android:textStyle="bold" />
                </LinearLayout>

                <View
                    android:layout_width="match_parent"
                    android:layout_height="1dp"
                    android:background="@color/divider_color" />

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
                            android:text="@string/dnd_policy_title"
                            android:textColor="@color/text_primary"
                            android:textSize="13sp" />

                        <TextView
                            android:id="@+id/tvPermDndPolicyStatus"
                            android:layout_width="wrap_content"
                            android:layout_height="wrap_content"
                            android:layout_marginTop="2dp"
                            android:text="@string/dnd_policy_sub"
                            android:textColor="@color/text_secondary"
                            android:textSize="11sp" />
                    </LinearLayout>

                    <TextView
                        android:id="@+id/badgeDndPolicyPerm"
                        android:layout_width="wrap_content"
                        android:layout_height="wrap_content"
                        android:textColor="@color/status_ok"
                        android:textSize="12sp"
                        android:textStyle="bold" />
                </LinearLayout>

                <View
                    android:layout_width="match_parent"
                    android:layout_height="1dp"
                    android:background="@color/divider_color" />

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
                            android:text="@string/overlay_title"
                            android:textColor="@color/text_primary"
                            android:textSize="13sp" />

                        <TextView
                            android:id="@+id/tvPermOverlayStatus"
                            android:layout_width="wrap_content"
                            android:layout_height="wrap_content"
                            android:layout_marginTop="2dp"
                            android:text="@string/overlay_sub"
                            android:textColor="@color/text_secondary"
                            android:textSize="11sp" />
                    </LinearLayout>

                    <TextView
                        android:id="@+id/badgeOverlayPerm"
                        android:layout_width="wrap_content"
                        android:layout_height="wrap_content"
                        android:textColor="@color/status_ok"
                        android:textSize="12sp"
                        android:textStyle="bold" />
                </LinearLayout>

                <View
                    android:id="@+id/dividerFullScreenPerm"
                    android:layout_width="match_parent"
                    android:layout_height="1dp"
                    android:background="@color/divider_color"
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
                            android:text="@string/fullscreen_title"
                            android:textColor="@color/text_primary"
                            android:textSize="13sp" />

                        <TextView
                            android:id="@+id/tvPermFullScreenStatus"
                            android:layout_width="wrap_content"
                            android:layout_height="wrap_content"
                            android:layout_marginTop="2dp"
                            android:text="@string/fullscreen_sub"
                            android:textColor="@color/text_secondary"
                            android:textSize="11sp" />
                    </LinearLayout>

                    <TextView
                        android:id="@+id/badgeFullScreenPerm"
                        android:layout_width="wrap_content"
                        android:layout_height="wrap_content"
                        android:textColor="@color/status_ok"
                        android:textSize="12sp"
                        android:textStyle="bold" />
                </LinearLayout>

                <View
                    android:layout_width="match_parent"
                    android:layout_height="1dp"
                    android:background="@color/divider_color" />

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
                            android:text="@string/device_settings_title"
                            android:textColor="@color/text_primary"
                            android:textSize="13sp" />

                        <TextView
                            android:layout_width="wrap_content"
                            android:layout_height="wrap_content"
                            android:layout_marginTop="2dp"
                            android:text="@string/device_settings_sub"
                            android:textColor="@color/text_secondary"
                            android:textSize="11sp" />
                    </LinearLayout>

                    <TextView
                        android:layout_width="wrap_content"
                        android:layout_height="wrap_content"
                        android:text="@string/open_label"
                        android:textColor="@color/accent_teal"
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
            app:cardBackgroundColor="@color/bg_card"
            app:cardCornerRadius="16dp"
            app:cardElevation="0dp"
            app:strokeColor="@color/border_card"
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
                        android:text="@string/event_log_title"
                        android:textColor="@color/text_primary"
                        android:textSize="14sp"
                        android:textStyle="bold" />

                    <TextView
                        android:id="@+id/btnClearLog"
                        android:layout_width="wrap_content"
                        android:layout_height="wrap_content"
                        android:padding="4dp"
                        android:text="@string/clear_log_btn"
                        android:textColor="@color/text_secondary"
                        android:textSize="12sp" />
                </LinearLayout>

                <TextView
                    android:id="@+id/tvEventLog"
                    android:layout_width="match_parent"
                    android:layout_height="wrap_content"
                    android:layout_marginTop="8dp"
                    android:background="@color/log_bg"
                    android:fontFamily="monospace"
                    android:padding="12dp"
                    android:text="@string/no_events_yet"
                    android:textColor="@color/log_text"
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

  const colorsXml = `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="bg_screen">#F1F5F9</color>
    <color name="bg_card">#FFFFFF</color>
    <color name="bg_subpanel">#F8FAFC</color>
    <color name="border_card">#E2E8F0</color>
    <color name="divider_color">#F1F5F9</color>
    <color name="text_primary">#0F172A</color>
    <color name="text_secondary">#64748B</color>
    <color name="text_tertiary">#334155</color>
    <color name="accent_teal">#0F766E</color>
    <color name="accent_teal_bg">#CCFBF1</color>
    <color name="badge_neutral_bg">#E2E8F0</color>
    <color name="badge_neutral_text">#334155</color>
    <color name="status_ok">#0F766E</color>
    <color name="status_warn">#D97706</color>
    <color name="status_err">#DC2626</color>
    <color name="log_bg">#0F172A</color>
    <color name="log_text">#CBD5E1</color>
</resources>
`;

  const colorsNightXml = `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="bg_screen">#0B1120</color>
    <color name="bg_card">#111827</color>
    <color name="bg_subpanel">#1E293B</color>
    <color name="border_card">#1F2937</color>
    <color name="divider_color">#1F2937</color>
    <color name="text_primary">#F8FAFC</color>
    <color name="text_secondary">#94A3B8</color>
    <color name="text_tertiary">#CBD5E1</color>
    <color name="accent_teal">#14B8A6</color>
    <color name="accent_teal_bg">#134E4A</color>
    <color name="badge_neutral_bg">#1E293B</color>
    <color name="badge_neutral_text">#CBD5E1</color>
    <color name="status_ok">#2DD4BF</color>
    <color name="status_warn">#FBBF24</color>
    <color name="status_err">#F87171</color>
    <color name="log_bg">#020617</color>
    <color name="log_text">#94A3B8</color>
</resources>
`;

  const themesXml = `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <style name="Theme.DndPlus" parent="Theme.Material3.Light.NoActionBar">
        <item name="colorPrimary">@color/accent_teal</item>
        <item name="android:windowBackground">@color/bg_screen</item>
        <item name="android:statusBarColor">@color/bg_screen</item>
        <item name="android:windowLightStatusBar">true</item>
    </style>
</resources>
`;

  const themesNightXml = `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <style name="Theme.DndPlus" parent="Theme.Material3.Dark.NoActionBar">
        <item name="colorPrimary">@color/accent_teal</item>
        <item name="android:windowBackground">@color/bg_screen</item>
        <item name="android:statusBarColor">@color/bg_screen</item>
        <item name="android:windowLightStatusBar">false</item>
    </style>
</resources>
`;

  const stringsXml = `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <string name="app_name">DND Plus</string>
    <string name="header_subtitle">Smart call &amp; alarm management for sleep and DND</string>
    <string name="dnd_active_badge">DND On</string>
    <string name="dnd_normal_badge">Normal</string>
    <string name="theme_system">Auto</string>
    <string name="theme_light">Light</string>
    <string name="theme_dark">Dark</string>
    <string name="lang_label">EN</string>

    <!-- Profiles -->
    <string name="profiles_title">Quick Profiles</string>
    <string name="profile_night">Night Sleep</string>
    <string name="profile_nap">Power Nap</string>
    <string name="profile_meeting">Meeting</string>
    <string name="profile_desc_night">Night preset: Unknown/Private calls alert, 40% auto ring, fade-in &amp; repeat bypass</string>
    <string name="profile_desc_nap">Nap preset: 1h timer ready, Private/Unknown Mobile &amp; Starred alerts</string>
    <string name="profile_desc_meeting">Meeting preset: Only Starred contacts &amp; repeated urgent calls (soft 15% volume)</string>
    <string name="profile_desc_custom">Custom rules configured by you</string>

    <!-- Master Sleep Card -->
    <string name="service_active_title">Sleep Mode is active</string>
    <string name="service_inactive_title">Service is off</string>
    <string name="service_inactive_sub">Does not run in background during the day</string>
    <string name="service_active_calls_on">Monitoring calls on %1$s</string>
    <string name="service_active_calls_off">Call monitoring paused (%1$s)</string>
    <string name="sync_dnd_title">Sync phone DND automatically</string>
    <string name="sync_dnd_sub">Turning DND Plus on/off also toggles system Do Not Disturb</string>
    <string name="sim_filter_title">Monitor which SIM card?</string>
    <string name="sim_all">Both SIMs</string>
    <string name="sim_1">SIM 1 only</string>
    <string name="sim_2">SIM 2 only</string>
    <string name="sim_short_all">Both SIMs</string>
    <string name="sim_short_1">SIM 1</string>
    <string name="sim_short_2">SIM 2</string>
    <string name="dnd_scope_title">Alert activation condition</string>
    <string name="dnd_scope_any">When DND On</string>
    <string name="dnd_scope_priority">Priority/Alarms</string>
    <string name="dnd_scope_always">Always Active</string>
    <string name="dnd_desc_any">Alerts play whenever system Do Not Disturb is active</string>
    <string name="dnd_desc_priority">Only in Priority or Alarms DND (stays quiet in Total Silence)</string>
    <string name="dnd_desc_always">Active whenever DND Plus is enabled, even if system DND is off</string>
    <string name="sleep_timer_title">Quick Sleep Timer</string>
    <string name="timer_off">Off</string>
    <string name="timer_30m">30 min</string>
    <string name="timer_1h">1 hr</string>
    <string name="timer_2h">2 hr</string>
    <string name="timer_remaining">Auto turn-off in %1$d min</string>
    <string name="schedule_title">Nightly auto schedule</string>
    <string name="schedule_sub">Automatically turn Sleep Mode on &amp; off on selected days</string>
    <string name="schedule_start_label">Start: %1$s</string>
    <string name="schedule_end_label">End: %1$s</string>
    <string name="add_quick_tile">Add DND Plus button to Quick Settings shade</string>

    <!-- Call Rules Card -->
    <string name="call_rules_title">Incoming Call Rules</string>
    <string name="call_rules_sub">Choose which caller groups wake screen &amp; sound alarm</string>
    <string name="call_private_title">Private / Hidden numbers</string>
    <string name="call_private_sub">Withheld, unknown, or blank caller IDs</string>
    <string name="call_mobile_title">Unknown mobile numbers</string>
    <string name="call_mobile_sub">Unsaved mobile callers</string>
    <string name="call_landline_title">Unknown landlines</string>
    <string name="call_landline_sub">Unsaved local or regional fixed lines</string>
    <string name="call_service_title">Service / International</string>
    <string name="call_service_sub">Shortcodes, special prefixes &amp; foreign numbers</string>
    <string name="call_starred_title">Starred contacts</string>
    <string name="call_starred_sub">Only contacts marked as favorite</string>
    <string name="call_saved_title">All saved contacts</string>
    <string name="call_saved_sub">Keep off so regular contacts stay silent during sleep</string>
    <string name="repeat_bypass_title">Repeat caller emergency bypass</string>
    <string name="repeat_bypass_sub">Alert even muted callers if they call twice quickly</string>
    <string name="repeat_window_label">Window:</string>
    <string name="repeat_3m">3 min</string>
    <string name="repeat_5m">5 min</string>
    <string name="repeat_10m">10 min</string>
    <string name="exceptions_btn">Manage VIP &amp; Muted Lists</string>
    <string name="exceptions_summary">VIP (always ring): %1$d · Muted (never alarm): %2$d</string>
    <string name="prefix_rules_title">Allowed &amp; Blocked Prefixes</string>
    <string name="prefix_rules_sub">Auto-silence ad prefixes like 0942 or allow specific prefixes</string>
    <string name="prefix_summary">Allowed: %1$d · Blocked: %2$d</string>
    <string name="prefix_summary_with_preview">Allowed: %1$d · Blocked: %2$d (%3$s)</string>
    <string name="blocked_prefixes_btn">Blocked Prefixes</string>
    <string name="allowed_prefixes_btn">Allowed Prefixes</string>

    <!-- Audio & Behavior Card -->
    <string name="audio_card_title">Sound, Volume &amp; Alert Behavior</string>
    <string name="sound_default">System default alarm sound</string>
    <string name="sound_custom_unnamed">Custom audio file selected</string>
    <string name="sound_selected">Selected sound: %1$s</string>
    <string name="pick_ringtone_btn">Choose Ringtone / Alarm (Standard Picker)</string>
    <string name="pick_audio_btn">Pick Audio File (MP3)</string>
    <string name="reset_sound_btn">Reset</string>
    <string name="auto_vol_title">Auto adjust ring volume</string>
    <string name="auto_vol_sub">Lower ring volume on sleep and restore after wake-up</string>
    <string name="sleep_vol_label">Ring volume in sleep mode:</string>
    <string name="awake_vol_label">Ring volume after turning off:</string>
    <string name="fade_in_title">Ascending volume (Fade-in)</string>
    <string name="fade_in_sub">Gradually raise alarm over 12s to avoid sudden shock</string>
    <string name="alarm_duration_label">Max alarm duration:</string>
    <string name="seconds_unit">%1$d sec</string>
    <string name="wake_screen_title">Turn screen on during alert</string>
    <string name="vibrate_title">Vibrate during alert</string>
    <string name="hw_dismiss_title">Dismiss alarm with Power or Volume key</string>
    <string name="test_alert_btn">Test Alarm &amp; Screen</string>
    <string name="stop_alert_btn">Stop</string>

    <!-- Permissions & Logs -->
    <string name="perms_card_title">Smart Permissions &amp; System</string>
    <string name="runtime_perms_title">Permissions needed for your settings</string>
    <string name="checking_status">Checking status...</string>
    <string name="dnd_policy_title">Automatic DND &amp; Volume control access</string>
    <string name="dnd_policy_sub">Required for one-tap DND &amp; ring volume control</string>
    <string name="overlay_title">Display over other apps (Overlay)</string>
    <string name="overlay_sub">Allows opening alert screen above lockscreen</string>
    <string name="fullscreen_title">Full-screen intent permission</string>
    <string name="fullscreen_sub">Required on Android 14+ to wake lockscreen</string>
    <string name="device_settings_title">Background &amp; battery optimization settings</string>
    <string name="device_settings_sub">On Xiaomi/MIUI: enable Autostart &amp; Lock screen display</string>
    <string name="open_label">Open</string>
    <string name="event_log_title">Event Log</string>
    <string name="clear_log_btn">Clear</string>
    <string name="no_events_yet">No call events recorded yet.</string>

    <!-- Day names short -->
    <string name="day_sat">Sa</string>
    <string name="day_sun">Su</string>
    <string name="day_mon">Mo</string>
    <string name="day_tue">Tu</string>
    <string name="day_wed">We</string>
    <string name="day_thu">Th</string>
    <string name="day_fri">Fr</string>
</resources>
`;

  const stringsFaXml = `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <string name="app_name">DND Plus</string>
    <string name="header_subtitle">مدیریت هوشمند تماس‌های ورودی در زمان خواب و DND</string>
    <string name="dnd_active_badge">DND فعال</string>
    <string name="dnd_normal_badge">حالت عادی</string>
    <string name="theme_system">خودکار</string>
    <string name="theme_light">روشن</string>
    <string name="theme_dark">تیره</string>
    <string name="lang_label">فا</string>

    <!-- Profiles -->
    <string name="profiles_title">پروفیل‌های آماده</string>
    <string name="profile_night">خواب شب</string>
    <string name="profile_nap">چرت نیمروزی</string>
    <string name="profile_meeting">جلسه کاری</string>
    <string name="profile_desc_night">پروفیل شب: زنگ برای ناشناس و Private، صدای ۴۰٪، شروع تدریجی و تماس تکراری</string>
    <string name="profile_desc_nap">پروفیل چرت: آماده تایمر ۱ ساعته، هشدار Private، موبایل ناشناس و برگزیده‌ها</string>
    <string name="profile_desc_meeting">پروفیل جلسه: فقط مخاطبین برگزیده و تماس تکراری اضطراری با صدای ملایم ۱۵٪</string>
    <string name="profile_desc_custom">تنظیمات سفارشی انتخاب‌شده توسط شما</string>

    <!-- Master Sleep Card -->
    <string name="service_active_title">حالت خواب فعال است</string>
    <string name="service_inactive_title">سرویس خاموش است</string>
    <string name="service_inactive_sub">در طول روز در پس‌زمینه اجرا نمی‌شود</string>
    <string name="service_active_calls_on">پایش تماس روی %1$s فعال است</string>
    <string name="service_active_calls_off">پایش تماس متوقف شده است (%1$s)</string>
    <string name="sync_dnd_title">تغییر همزمان DND گوشی</string>
    <string name="sync_dnd_sub">با روشن/خاموش کردن DND Plus، مزاحم‌نشوید گوشی هم تغییر کند</string>
    <string name="sim_filter_title">پایش روی کدام سیم‌کارت؟</string>
    <string name="sim_all">هر دو سیم‌کارت</string>
    <string name="sim_1">فقط سیم ۱</string>
    <string name="sim_2">فقط سیم ۲</string>
    <string name="sim_short_all">هر دو سیم</string>
    <string name="sim_short_1">سیم ۱</string>
    <string name="sim_short_2">سیم ۲</string>
    <string name="dnd_scope_title">شرط فعال شدن قوانین هشدار</string>
    <string name="dnd_scope_any">در حالت DND</string>
    <string name="dnd_scope_priority">به‌جز سکوت کامل</string>
    <string name="dnd_scope_always">همیشه (بی‌شرط)</string>
    <string name="dnd_desc_any">هر زمان DND گوشی روشن باشد هشدار پخش می‌شود</string>
    <string name="dnd_desc_priority">فقط در حالت Priority یا Alarms (در سکوت کامل زنگ نزند)</string>
    <string name="dnd_desc_always">تا زمانی که DND Plus روشن است اجرا می‌شود، حتی اگر DND گوشی خاموش باشد</string>
    <string name="sleep_timer_title">تایمر خواب سریع</string>
    <string name="timer_off">خاموش</string>
    <string name="timer_30m">۳۰ دقیقه</string>
    <string name="timer_1h">۱ ساعت</string>
    <string name="timer_2h">۲ ساعت</string>
    <string name="timer_remaining">خاموشی خودکار در %1$d دقیقه دیگر</string>
    <string name="schedule_title">زمان‌بندی خودکار شبانه</string>
    <string name="schedule_sub">روشن و خاموش شدن خودکار در ساعت مشخص و روزهای منتخب</string>
    <string name="schedule_start_label">شروع: %1$s</string>
    <string name="schedule_end_label">پایان: %1$s</string>
    <string name="add_quick_tile">افزودن دکمه DND Plus به منوی کشویی بالای گوشی</string>

    <!-- Call Rules Card -->
    <string name="call_rules_title">فیلتر و هشدار تماس‌ها</string>
    <string name="call_rules_sub">انتخاب گروه‌هایی که صفحه را روشن و آلارم را پخش کنند</string>
    <string name="call_private_title">شماره‌های Private / مخفی</string>
    <string name="call_private_sub">تماس‌های بدون شماره (Unknown / Hidden)</string>
    <string name="call_mobile_title">موبایل‌های ناشناس</string>
    <string name="call_mobile_sub">شماره‌های همراه ذخیره‌نشده (09...)</string>
    <string name="call_landline_title">تلفن‌های ثابت ناشناس</string>
    <string name="call_landline_sub">شماره‌های ثابت شهری یا بین‌شهری ذخیره‌نشده</string>
    <string name="call_service_title">شماره‌های خدماتی / بین‌الملل</string>
    <string name="call_service_sub">کدهای کوتاه، خارج از کشور و سرشماره‌های خاص</string>
    <string name="call_starred_title">مخاطبین برگزیده (Starred)</string>
    <string name="call_starred_sub">فقط مخاطبینی که ستاره‌دار کرده‌اید</string>
    <string name="call_saved_title">همه مخاطبین ذخیره‌شده</string>
    <string name="call_saved_sub">برای بی‌صدا ماندن مخاطبین عادی، خاموش بگذارید</string>
    <string name="repeat_bypass_title">تماس تکراری اضطراری</string>
    <string name="repeat_bypass_sub">اگر یک شماره در چند دقیقه ۲ بار زنگ زد، حتی در سکوت آلارم بزند</string>
    <string name="repeat_window_label">بازه تکرار:</string>
    <string name="repeat_3m">۳ دقیقه</string>
    <string name="repeat_5m">۵ دقیقه</string>
    <string name="repeat_10m">۱۰ دقیقه</string>
    <string name="exceptions_btn">مدیریت لیست VIP و مسدود</string>
    <string name="exceptions_summary">لیست VIP (همیشه آلارم): %1$d · لیست مسدود (همیشه بی‌صدا): %2$d</string>
    <string name="prefix_rules_title">پیش‌شماره‌های مجاز و غیرمجاز</string>
    <string name="prefix_rules_sub">مسدودسازی پیش‌شماره‌های تبلیغاتی مثل 0942 یا مجاز کردن پیش‌شماره‌های دلخواه</string>
    <string name="prefix_summary">مجاز: %1$d · غیرمجاز: %2$d</string>
    <string name="prefix_summary_with_preview">مجاز: %1$d · غیرمجاز: %2$d (%3$s)</string>
    <string name="blocked_prefixes_btn">پیش‌شماره‌های مسدود</string>
    <string name="allowed_prefixes_btn">پیش‌شماره‌های مجاز</string>

    <!-- Audio & Behavior Card -->
    <string name="audio_card_title">صدا، ولوم و رفتار هشدار</string>
    <string name="sound_default">صدای پیش‌فرض آلارم سیستم</string>
    <string name="sound_custom_unnamed">فایل صوتی سفارشی انتخاب شده</string>
    <string name="sound_selected">صدای انتخابی: %1$s</string>
    <string name="pick_ringtone_btn">انتخاب صدای زنگ / آلارم (استاندارد)</string>
    <string name="pick_audio_btn">انتخاب فایل صوتی (MP3)</string>
    <string name="reset_sound_btn">پیش‌فرض</string>
    <string name="auto_vol_title">تنظیم خودکار بلندی صدای زنگ</string>
    <string name="auto_vol_sub">تغییر صدا در زمان خواب و بازگشت پس از خاموشی</string>
    <string name="sleep_vol_label">بلندی صدا در حالت خواب:</string>
    <string name="awake_vol_label">بلندی زنگ پس از خاموش کردن:</string>
    <string name="fade_in_title">افزایش تدریجی صدای آلارم (Fade-in)</string>
    <string name="fade_in_sub">شروع ملایم صدا و افزایش تدریجی در ۱۲ ثانیه برای بیداری آرام</string>
    <string name="alarm_duration_label">مدت زمان پخش حداکثری آلارم:</string>
    <string name="seconds_unit">%1$d ثانیه</string>
    <string name="wake_screen_title">روشن کردن صفحه هنگام هشدار</string>
    <string name="vibrate_title">لرزش (ویبره) هنگام هشدار</string>
    <string name="hw_dismiss_title">قطع سریع آلارم با دکمه پاور یا ولوم</string>
    <string name="test_alert_btn">تست آلارم و صفحه</string>
    <string name="stop_alert_btn">توقف</string>

    <!-- Permissions & Logs -->
    <string name="perms_card_title">دسترسی‌های هوشمند و سیستم</string>
    <string name="runtime_perms_title">دسترسی‌های مورد نیاز بر اساس تنظیمات</string>
    <string name="checking_status">بررسی وضعیت...</string>
    <string name="dnd_policy_title">اجازه روشن/خاموش کردن خودکار DND</string>
    <string name="dnd_policy_sub">برای عملکرد تک‌کلیکی و تغییر بلندی زنگ</string>
    <string name="overlay_title">نمایش روی برنامه‌های دیگر (Overlay)</string>
    <string name="overlay_sub">برای باز شدن فوری پنجره هشدار در حالت قفل</string>
    <string name="fullscreen_title">مجوز اعلان تمام‌صفحه (Full Screen)</string>
    <string name="fullscreen_sub">برای بیدار کردن صفحه قفل در اندروید ۱۴+</string>
    <string name="device_settings_title">تنظیمات پس‌زمینه و باتری دستگاه</string>
    <string name="device_settings_sub">در شیائومی: Autostart و نمایش روی صفحه قفل را فعال کنید</string>
    <string name="open_label">باز کردن</string>
    <string name="event_log_title">گزارش رویدادها</string>
    <string name="clear_log_btn">پاک کردن</string>
    <string name="no_events_yet">هنوز رویدادی ثبت نشده است.</string>

    <!-- Day names short -->
    <string name="day_sat">ش</string>
    <string name="day_sun">ی</string>
    <string name="day_mon">د</string>
    <string name="day_tue">س</string>
    <string name="day_wed">چ</string>
    <string name="day_thu">پ</string>
    <string name="day_fri">ج</string>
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
        working-directory: android-app
        run: gradle assembleDebug --no-daemon

      - name: Upload APK Artifact
        uses: actions/upload-artifact@v4
        with:
          name: DndPlus-debug-apk
          path: android-app/app/build/outputs/apk/debug/app-debug.apk
`;

  const readmeMd = `# DND Plus — مدیریت هوشمند تماس‌های ورودی در زمان خواب و DND

یک اپلیکیشن اندرویدی رایگان، سبک و متن‌باز برای مدیریت کامل تماس‌های ورودی هنگام خواب یا در وضعیت **مزاحم‌نشوید (Do Not Disturb)**.

تمام قوانین برنامه — از پروفایل‌های آماده، زمان‌بندی خودکار شبانه و تماس تکراری اضطراری گرفته تا انتخاب سیم‌کارت، لیست شماره‌های VIP/مسدود، صدای آلارم، افکت صعودی (Fade-in) و تم تیره — مستقیماً از داخل برنامه قابل شخصی‌سازی هستند و **دسترسی‌ها (Permissions) دقیقاً بر اساس گزینه‌های فعال‌شده توسط شما درخواست می‌شوند.**

> **نکته امنیتی و نصب آسان:** برای جلوگیری از مسدودسازی نصب توسط **Google Play Protect** هنگام نصب مستقیم APK، این برنامه هیچ دسترسی حساسی به پیامک (\`RECEIVE_SMS\` / \`READ_SMS\`)، دسترسی‌پذیری یا خواندن اعلان‌ها درخواست نمی‌کند. *(برای استثنای پیامک‌های مهم در زمان خواب می‌توانید از بخش تنظیمات بومی اندروید: \`Settings → Do Not Disturb → People → Messages\` استفاده کنید.)*

---

## 📥 دانلود آخرین نسخه (فایل نصب APK)

برای استفاده از برنامه نیازی به کامپایل یا نصب Android Studio ندارید. آخرین نسخه آماده نصب همیشه از بخش **Actions** گیت‌هاب قابل دانلود است:

1. در همین صفحه گیت‌هاب، وارد تب **[Actions](../../actions)** در نوار بالا شوید.
2. روی آخرین اجرای موفق (دارای تیک سبز ✅) با عنوان **Build Android APK** کلیک کنید.
3. به پایین صفحه بروید و در بخش **Artifacts** فایل **\`DndPlus-debug-apk\`** را دانلود کنید.
4. فایل زیپ دانلودشده را استخراج (Extract) کرده و فایل **\`app-debug.apk\`** را روی گوشی اندرویدی خود نصب کنید.

> **نکته:** برای دانلود فایل‌ها از بخش Actions در گیت‌هاب، باید با حساب کاربری خود وارد GitHub (Sign in) شده باشید.

---

## ✨ امکانات و تنظیمات قابل شخصی‌سازی

### ۱. پروفایل‌های یک‌لمسی، تایمر خواب و زمان‌بندی خودکار شبانه
- **پروفایل‌های آماده (Quick Profiles):** با یک لمس بین حالت‌های **خواب شب**، **چرت کوتاه (پخش خودکار تایمر ۱ ساعته)**، **جلسه (بدون بیدار کردن صفحه و ویبره سبک)** یا تنظیمات **سفارشی** جابه‌جا شوید.
- **تایمر خواب (Sleep Timer):** فعال‌سازی شمارنده خاموشی خودکار (**۳۰ دقیقه**، **۱ ساعت** یا **۲ ساعت**) برای چرت‌های کوتاه تا پس از پایان زمان، حالت خواب و DND به‌صورت خودکار خاموش شوند.
- **زمان‌بندی خودکار شبانه (Nightly Schedule):** تعیین ساعت شروع و پایان دلخواه و انتخاب روزهای هفته تا برنامه به‌طور خودکار در زمان خواب روشن و صبح خاموش شود *(سازگار با اندروید ۸ تا ۱۴+ بدون نیاز به مجوز خاص Extra Exact Alarm در اندروید ۱۳ و ۱۴)*.
- **دکمه سریع در نوار بالای گوشی (Quick Settings Tile):** بدون اجرای بی‌مورد در طول روز؛ با یک لمس از منوی کشویی بالای گوشی (کنار Wi-Fi و DND) حالت خواب و DND سیستم را همگام کنترل کنید.

### ۲. فیلتر سیم‌کارت و شرط DND
- **انتخاب سیم‌کارت:** قابلیت تعیین پایش برای **هر دو سیم‌کارت**، **فقط سیم‌کارت ۱** یا **فقط سیم‌کارت ۲**.
- **شرط فعال‌سازی هشدار:** انتخاب بین «فقط در حالت DND گوشی»، «فقط Priority و Alarms (به‌جز سکوت کامل Total Silence)» یا «همیشه فعال در حالت خواب».

### ۳. تماس تکراری اضطراری + پیش‌شماره‌های مجاز/غیرمجاز + لیست VIP و مسدود
- **فهرست پیش‌شماره‌های مجاز و غیرمجاز (Prefix Rules):** تعریف دلخواه پیش‌شماره‌هایی که همیشه آلارم بزنند یا همیشه بی‌صدا بمانند (پشتیبانی از اعداد فارسی و انگلیسی، پیش‌شماره‌های ایران مثل \`0942\` و \`02188\` و پیش‌شماره‌های بین‌المللی مثل \`+44\`). پیش‌شماره موبایل‌های تبلیغاتی ایران (**\`0942\`**) به‌صورت پیش‌فرض در لیست غیرمجاز قرار دارد تا حتی در صورت فعال بودن تماس‌های ناشناس یا تماس تکراری، مزاحم خواب نشود و هر زمان قابل حذف یا ویرایش است. *(در صورت هم‌پوشانی، پیش‌شماره طولانی‌تر/دقیق‌تر برنده است.)*
- **عبور اضطراری تماس تکراری (Repeat Caller Bypass):** اگر شماره‌ای که در حالت عادی سایلنت است ظرف **۳، ۵ یا ۱۰ دقیقه** دو بار پشت‌سرهم زنگ بزند، آلارم اضطراری فعال می‌شود تا تماس‌های واقعی اضطراری از دست نروند.
- **فهرست VIP (همیشه آلارم بزند):** افزودن شماره‌ها یا پیش‌شماره‌های خاص (مثلاً اعضای خانواده) که حتی در صورت سایلنت بودن همه تماس‌ها یا مسدود بودن پیش‌شماره، همیشه آلارم بزنند.
- **فهرست مسدود خواب (همیشه ساکت بماند):** افزودن شماره‌های مزاحم که حتی در صورت فعال بودن تماس تکراری یا سایر قوانین، در زمان خواب آلارم نزنند.
- **گروه‌های مجاز تماس:** روشن/خاموش کردن جداگانه برای:
  - **شماره‌های Private / مخفی**
  - **موبایل‌های ناشناس** (شماره‌های همراه ذخیره‌نشده مثل \`09...\`)
  - **تلفن‌های ثابت ناشناس** (شماره‌های شهری و بین‌شهری)
  - **شماره‌های خدماتی / بین‌الملل**
  - **مخاطبین برگزیده (Starred)**
  - **همه مخاطبین ذخیره‌شده**

### ۴. تم تیره، دوزبانه بودن، ولوم صعودی و کنترل‌های سخت‌افزاری
- **تم تیره و روشن (Dark Mode):** دکمه سریع تغییر ظاهر در بالای صفحه بین حالت **خودکار (سیستم)**، **تیره (مخصوص شب)** و **روشن**.
- **پشتیبانی دوزبانه (فارسی / English):** تغییر فوری زبان تمام رابط کاربری، اعلان‌ها و کاشی Quick Settings از داخل برنامه با دکمه بالای صفحه (\`فا / EN\`).
- **صدای زنگ تدریجی / صعودی (Ascending Fade-in):** شروع ملایم صدای آلارم و افزایش نرم طی ۱۲ ثانیه تا از شوک بیدار شدن ناگهانی جلوگیری شود (قابل روشن/خاموش کردن).
- **انتخاب استاندارد صدای آلارم:** انتخاب از زنگ‌های سیستم اندروید/شیائومی یا انتخاب مستقیم فایل صوتی (MP3).
- **تنظیم خودکار بلندی صدای زنگ:** کاهش خودکار صدا هنگام شروع خواب (مثلاً **۴۰٪**) و بازگشت خودکار به مقدار دلخواه (مثلاً **۱۰۰٪**) پس از خاموش کردن.
- **مدت زمان و رفتار هشدار:** مدت آلارم قابل تنظیم (**۱۰ تا ۱۲۰ ثانیه**)، بیدارسازی صفحه، ویبره و قابلیت **قطع سریع آلارم با دکمه پاور یا ولوم**.
- **سازگار با همه گوشی‌های اندرویدی:** قابل اجرا روی تمام برندها (سامسونگ، شیائومی/پوکو/ردمی، پیکسل، وان‌پلاس و...) از **اندروید ۸.۰ تا اندروید ۱۴+**.

### ۵. دسترسی‌های هوشمند بر اساس تنظیمات شما (Settings-Driven Permissions)
برنامه هیچ مجوزی را بی‌دلیل درخواست نمی‌کند؛ لیست دسترسی‌های مورد نیاز به‌صورت لحظه‌ای بر اساس گزینه‌های انتخابی شما محاسبه می‌شود:
- مجوز **تماس و گزارش تماس (\`READ_PHONE_STATE\` / \`READ_CALL_LOG\`)** فقط در صورت فعال بودن پایش تماس درخواست می‌شود.
- مجوز **مخاطبین (\`READ_CONTACTS\`)** تنها زمانی لازم است که قوانین شما نیاز به تفکیک مخاطب از شماره ناشناس داشته باشد.

---

## 📱 راهنمای راه‌اندازی اولیه روی گوشی

1. برنامه را باز کرده و در صورت نیاز یکی از **پروفایل‌های آماده** یا قوانین **سیم‌کارت، تماس، زمان‌بندی و لیست VIP** را تنظیم کنید (دسترسی‌های لازم به‌صورت خودکار درخواست می‌شوند).
2. در بخش دسترسی‌ها، **اجازه تغییر خودکار DND** را تایید کنید تا دکمه سریع بالای گوشی، زمان‌بندی خودکار و تغییر خودکار بلندی صدا کار کنند.
3. مجوز **نمایش روی برنامه‌های دیگر (Overlay)** (و در اندروید ۱۴+ مجوز **اعلان تمام‌صفحه / Full Screen**) را فعال کنید تا صفحه در حالت قفل روشن شود.
4. دکمه **«افزودن دکمه DND Plus به منوی کشویی بالای گوشی»** را بزنید تا از نوار ابزار بالای گوشی به آن دسترسی داشته باشید.

### تنظیمات تکمیلی مخصوص گوشی‌های شیائومی / Poco / Redmi (MIUI / HyperOS)
روی گوشی‌های شیائومی، از داخل برنامه گزینه **«تنظیمات پس‌زمینه و باتری دستگاه»** را لمس کرده و این موارد را فعال کنید:
- **Autostart (شروع خودکار):** روشن
- **Battery saver (مصرف باتری):** روی **No restrictions (بدون محدودیت)**
- **Show on Lock screen (نمایش روی صفحه قفل):** همیشه مجاز
- **Display pop-up windows while running in the background:** همیشه مجاز

---

## 🛠 ساختار پروژه و بیلد از سورس

- \`android-app/\` — سورس کامل پروژه بومی اندروید با زبان Kotlin و طراحی Material 3 (\`minSdk = 26\`, \`targetSdk = 34\`)
- \`.github/workflows/build-apk.yml\` — ورک‌فلوی ساخت خودکار APK در GitHub Actions با JDK 17 و Gradle 8.7
- \`src/\` — پنل وب برای شبیه‌سازی منطق تماس و پیش‌نمایش سورس کد

### بیلد دستی با Android Studio / Gradle
\`\`\`bash
cd android-app
gradle assembleDebug
\`\`\`
فایل خروجی در مسیر \`android-app/app/build/outputs/apk/debug/app-debug.apk\` ساخته می‌شود.

---

## English Overview

**DND Plus** is a free, open-source native Android app (\`minSdk 26\` / Android 8.0+, \`targetSdk 34\` / Android 14+) that gives you granular control over incoming call alerts while sleeping or in Do Not Disturb mode—without requesting Play Protect-blocked SMS or Accessibility permissions.

- **Quick Profiles, Sleep Timer & Nightly Schedule:** Switch between **Night Sleep**, **Power Nap** (auto 1h sleep timer), **Meeting**, or **Custom** presets with one tap, start countdown timers (\`30m / 1h / 2h\`), or configure automatic nightly start/end times per weekday.
- **Emergency Repeat Caller Bypass:** Automatically trigger an urgent alarm if a silent caller calls twice within a configurable \`3\`, \`5\`, or \`10\` minute window.
- **Allowed & Blocked Prefixes (0942 default):** Define custom allowed or blocked number prefixes (supports Persian/English digits, Iranian formats like \`0942\`/\`+98942\`/\`02188\`, and international \`+\`/\`00\` prefixes). \`0942\` advertising mobiles are blocked by default and can be removed or edited anytime; longest matching prefix wins.
- **VIP Whitelist & Sleep Blocklist:** Always ring for VIP numbers/prefixes (overrides prefix blocklists), or silence unwanted blocklist numbers during sleep (blocklist overrides repeat bypass).
- **Dark Mode & Bilingual UI (FA / EN):** Switch between Auto/Dark/Light themes and Persian/English instantly from the header bar.
- **Ascending Fade-in Alarm & Volume Automation:** Gently ramp alarm volume over 12 seconds, auto-lower system ringtone while sleeping (\`sleep %\` ↔ \`awake %\`), pick system ringtones or MP3 files, wake the lock screen, and dismiss alarms with **Power** or **Volume** keys.
- **Granular SIM & Caller Rules + Settings-Driven Permissions:** Filter **SIM 1 / SIM 2 / Both**, toggle **Private/Hidden**, **Unknown Mobile**, **Unknown Landline**, **Service/International**, **Starred Contacts**, and **Saved Contacts**; runtime permissions (\`READ_PHONE_STATE\`, \`READ_CALL_LOG\`, \`READ_CONTACTS\`) are requested strictly based on enabled rules.
- **Download APK:** Open the **[Actions](../../actions)** tab, select the latest green **Build Android APK** run, and download **\`DndPlus-debug-apk\`** from **Artifacts**.
`;

  return [
    {
      id: 'call_receiver',
      path: `app/src/main/java/${pkgPath}/CallReceiver.kt`,
      name: 'CallReceiver.kt',
      language: 'kotlin',
      apiTag: 'Telephony + VIP/Muted + Prefix Rules + Repeat Bypass',
      summaryFa: 'پایش تماس ورودی، بررسی VIP/مسدود، فیلتر پیش‌شماره‌های مجاز و غیرمجاز (0942)، دسته‌بندی مخاطب و تماس تکراری.',
      content: callReceiverKt,
    },
    {
      id: 'app_prefs',
      path: `app/src/main/java/${pkgPath}/AppPrefs.kt`,
      name: 'AppPrefs.kt',
      language: 'kotlin',
      apiTag: 'SharedPreferences · Dynamic Permissions',
      summaryFa: 'ذخیره تمام تنظیمات (پروفایل، تایمر، زمان‌بندی، پیش‌شماره‌های مجاز/غیرمجاز، VIP/مسدود، زبان و تم) و محاسبه پویای پرمیشن‌ها.',
      content: appPrefsKt,
    },
    {
      id: 'repeat_caller_tracker',
      path: `app/src/main/java/${pkgPath}/RepeatCallerTracker.kt`,
      name: 'RepeatCallerTracker.kt',
      language: 'kotlin',
      apiTag: 'Emergency Repeat Bypass',
      summaryFa: 'ثبت و تشخیص تماس‌های تکراری در بازه زمانی قابل تنظیم (۳/۵/۱۰ دقیقه).',
      content: repeatCallerTrackerKt,
    },
    {
      id: 'schedule_manager',
      path: `app/src/main/java/${pkgPath}/ScheduleManager.kt`,
      name: 'ScheduleManager.kt',
      language: 'kotlin',
      apiTag: 'AlarmManager · Sleep Timer & Nightly Schedule',
      summaryFa: 'مدیریت تایمر شمارنده معکوس چرت و زمان‌بندی خودکار شبانه بر اساس روزهای هفته.',
      content: scheduleManagerKt,
    },
    {
      id: 'schedule_receiver',
      path: `app/src/main/java/${pkgPath}/ScheduleReceiver.kt`,
      name: 'ScheduleReceiver.kt',
      language: 'kotlin',
      apiTag: 'BroadcastReceiver · Auto Toggle',
      summaryFa: 'روشن و خاموش کردن خودکار حالت خواب و همگام‌سازی کاشی در زمان‌های تنظیم‌شده.',
      content: scheduleReceiverKt,
    },
    {
      id: 'locale_helper',
      path: `app/src/main/java/${pkgPath}/LocaleHelper.kt`,
      name: 'LocaleHelper.kt',
      language: 'kotlin',
      apiTag: 'Theme & Bilingual FA/EN',
      summaryFa: 'اعمال تم تیره/روشن/خودکار و تغییر زبان فوری فارسی و انگلیسی در اکتیویتی‌ها.',
      content: localeHelperKt,
    },
    {
      id: 'sim_utils',
      path: `app/src/main/java/${pkgPath}/SimUtils.kt`,
      name: 'SimUtils.kt',
      language: 'kotlin',
      apiTag: 'SubscriptionManager · Dual SIM',
      summaryFa: 'فیلتر تماس‌های ورودی بر اساس انتخاب کاربر (همه سیم‌ها، فقط سیم ۱ یا فقط سیم ۲).',
      content: simUtilsKt,
    },
    {
      id: 'contact_utils',
      path: `app/src/main/java/${pkgPath}/ContactUtils.kt`,
      name: 'ContactUtils.kt',
      language: 'kotlin',
      apiTag: 'ContactsContract + Prefix Matching',
      summaryFa: 'تفکیک تماس مخاطب، ستاره‌دار، موبایل/ثابت/خدماتی/مخفی، تطبیق VIP/مسدود و فیلتر پیش‌شماره‌ها (مثل 0942 و بین‌الملل).',
      content: contactUtilsKt,
    },
    {
      id: 'call_alert_service',
      path: `app/src/main/java/${pkgPath}/CallAlertService.kt`,
      name: 'CallAlertService.kt',
      language: 'kotlin',
      apiTag: 'USAGE_ALARM · Fade-in · WakeLock · Key Dismiss',
      summaryFa: 'پخش آلارم با افکت صعودی (Fade-in)، بیدارسازی صفحه قفل و قطع سریع با کلید ولوم/پاور.',
      content: callAlertServiceKt,
    },
    {
      id: 'incoming_alert_activity',
      path: `app/src/main/java/${pkgPath}/IncomingAlertActivity.kt`,
      name: 'IncomingAlertActivity.kt',
      language: 'kotlin',
      apiTag: 'LockScreen Full-Screen UI',
      summaryFa: 'نمایش شماره یا نوع هشدار روی صفحه قفل با دکمه قطع و پشتیبانی از کلیدهای سخت‌افزاری.',
      content: incomingAlertActivityKt,
    },
    {
      id: 'call_state_tracker',
      path: `app/src/main/java/${pkgPath}/CallStateTracker.kt`,
      name: 'CallStateTracker.kt',
      language: 'kotlin',
      apiTag: 'Debounce',
      summaryFa: 'جلوگیری از اجرای تکراری آلارم در یک تماس.',
      content: callStateTrackerKt,
    },
    {
      id: 'dnd_utils',
      path: `app/src/main/java/${pkgPath}/DndUtils.kt`,
      name: 'DndUtils.kt',
      language: 'kotlin',
      apiTag: 'DND Policy + Auto Ring Volume',
      summaryFa: 'هماهنگ‌سازی DND سیستم، شرط فعال‌سازی و تغییر خودکار بلندی صدای زنگ بین خواب و بیداری.',
      content: dndUtilsKt,
    },
    {
      id: 'call_log_store',
      path: `app/src/main/java/${pkgPath}/CallLogStore.kt`,
      name: 'CallLogStore.kt',
      language: 'kotlin',
      apiTag: 'Diagnostics Log',
      summaryFa: 'ثبت گزارش آخرین رویدادهای تماس و زمان‌بندی در صفحه اصلی.',
      content: callLogStoreKt,
    },
    {
      id: 'dnd_plus_tile',
      path: `app/src/main/java/${pkgPath}/DndPlusTileService.kt`,
      name: 'DndPlusTileService.kt',
      language: 'kotlin',
      apiTag: 'TileService · Quick Settings',
      summaryFa: 'کاشی دوزبانه منوی کشویی بالای گوشی برای روشن/خاموش کردن یک‌کلیکی حالت خواب و DND.',
      content: dndPlusTileServiceKt,
    },
    {
      id: 'boot_receiver',
      path: `app/src/main/java/${pkgPath}/BootReceiver.kt`,
      name: 'BootReceiver.kt',
      language: 'kotlin',
      apiTag: 'Auto Restart & Reschedule',
      summaryFa: 'بازیابی زمان‌بندی شبانه و سرویس پس از راه‌اندازی مجدد یا تغییر ساعت گوشی.',
      content: bootReceiverKt,
    },
    {
      id: 'main_activity',
      path: `app/src/main/java/${pkgPath}/MainActivity.kt`,
      name: 'MainActivity.kt',
      language: 'kotlin',
      apiTag: 'Material 3 · Full Controls · Runtime Permissions',
      summaryFa: 'کنترل پروفایل‌ها، تایمر و زمان‌بندی، پیش‌شماره‌های مجاز/غیرمجاز (0942)، تماس تکراری، VIP/مسدود، زبان و تم.',
      content: mainActivityKt,
    },
    {
      id: 'manifest',
      path: 'app/src/main/AndroidManifest.xml',
      name: 'AndroidManifest.xml',
      language: 'xml',
      apiTag: 'Permissions · Receivers · Services',
      summaryFa: 'ثبت دسترسی‌های استاندارد تماس و زمان‌بندی (بدون دسترسی پیامک و بدون اینترنت).',
      content: manifestXml,
    },
    {
      id: 'activity_main_xml',
      path: 'app/src/main/res/layout/activity_main.xml',
      name: 'activity_main.xml',
      language: 'xml',
      apiTag: 'UI Layout',
      summaryFa: 'لایه Material 3 با پشتیبانی کامل از تم تیره/روشن، دوزبانه RTL/LTR و مدیریت پیش‌شماره‌ها.',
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
      id: 'colors_xml',
      path: 'app/src/main/res/values/colors.xml',
      name: 'colors.xml',
      language: 'xml',
      apiTag: 'Light Theme Colors',
      summaryFa: 'پالت رنگ روشن برنامه با کنتراست استاندارد Material 3.',
      content: colorsXml,
    },
    {
      id: 'colors_night_xml',
      path: 'app/src/main/res/values-night/colors.xml',
      name: 'values-night/colors.xml',
      language: 'xml',
      apiTag: 'Dark Theme Colors',
      summaryFa: 'پالت رنگ شبانه (Dark Mode) برای راحتی چشم در تاریکی.',
      content: colorsNightXml,
    },
    {
      id: 'themes_xml',
      path: 'app/src/main/res/values/themes.xml',
      name: 'themes.xml',
      language: 'xml',
      apiTag: 'Theme.DndPlus (Light)',
      summaryFa: 'تم پایه DayNight برای رابط روشن.',
      content: themesXml,
    },
    {
      id: 'themes_night_xml',
      path: 'app/src/main/res/values-night/themes.xml',
      name: 'values-night/themes.xml',
      language: 'xml',
      apiTag: 'Theme.DndPlus (Night)',
      summaryFa: 'تم DayNight برای حالت تیره و نوار وضعیت.',
      content: themesNightXml,
    },
    {
      id: 'strings_xml',
      path: 'app/src/main/res/values/strings.xml',
      name: 'values/strings.xml',
      language: 'xml',
      apiTag: 'English Resources',
      summaryFa: 'رشته‌های پایه انگلیسی برنامه.',
      content: stringsXml,
    },
    {
      id: 'strings_fa_xml',
      path: 'app/src/main/res/values-fa/strings.xml',
      name: 'values-fa/strings.xml',
      language: 'xml',
      apiTag: 'Persian Resources',
      summaryFa: 'ترجمه کامل فارسی تمام متون، دکمه‌ها و راهنماها.',
      content: stringsFaXml,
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
      summaryFa: 'راهنمای تمام امکانات، دانلود APK از Actions و تنظیمات دسترسی‌ها.',
      content: readmeMd,
    },
  ];
}
