package com.dndplus.callalert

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
    const val DEFAULT_ALARM_DURATION_SEC = 45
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
        prefs(context).edit().putString(KEY_VIP_NUMBERS, list.distinct().joinToString("\n")).apply()
    }

    fun getMutedNumbers(context: Context): List<String> =
        readNumberList(prefs(context).getString(KEY_MUTED_NUMBERS, ""))

    fun setMutedNumbers(context: Context, list: List<String>) {
        prefs(context).edit().putString(KEY_MUTED_NUMBERS, list.distinct().joinToString("\n")).apply()
    }

    fun getAllowedPrefixes(context: Context): List<String> =
        readNumberList(prefs(context).getString(KEY_ALLOWED_PREFIXES, ""))

    fun setAllowedPrefixes(context: Context, list: List<String>) {
        prefs(context).edit().putString(KEY_ALLOWED_PREFIXES, list.distinct().joinToString("\n")).apply()
    }

    fun getBlockedPrefixes(context: Context): List<String> {
        val p = prefs(context)
        if (!p.getBoolean(KEY_PREFIX_DEFAULTS_SEEDED, false)) {
            val existing = readNumberList(p.getString(KEY_BLOCKED_PREFIXES, ""))
            val seeded = if (existing.isEmpty()) DEFAULT_BLOCKED_PREFIXES else existing
            p.edit()
                .putString(KEY_BLOCKED_PREFIXES, seeded.joinToString("\n"))
                .putBoolean(KEY_PREFIX_DEFAULTS_SEEDED, true)
                .apply()
            return seeded
        }
        return readNumberList(p.getString(KEY_BLOCKED_PREFIXES, ""))
    }

    fun setBlockedPrefixes(context: Context, list: List<String>) {
        prefs(context).edit()
            .putString(KEY_BLOCKED_PREFIXES, list.distinct().joinToString("\n"))
            .putBoolean(KEY_PREFIX_DEFAULTS_SEEDED, true)
            .apply()
    }

    private fun readNumberList(raw: String?): List<String> =
        raw.orEmpty()
            .split("\n", ",")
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
