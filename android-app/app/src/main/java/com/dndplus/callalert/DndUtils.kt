package com.dndplus.callalert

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
