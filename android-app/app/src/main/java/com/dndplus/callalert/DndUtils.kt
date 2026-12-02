package com.dndplus.callalert

import android.app.NotificationManager
import android.content.Context
import android.provider.Settings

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
