package com.dndplus.callalert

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
    const val DEFAULT_ALARM_DURATION_SEC = 45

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
