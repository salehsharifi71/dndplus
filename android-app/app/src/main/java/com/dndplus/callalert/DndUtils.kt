package com.dndplus.callalert

import android.app.NotificationManager
import android.content.Context

object DndUtils {

    fun isDndEnabled(context: Context): Boolean {
        val notificationManager =
            context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        val filter = notificationManager.currentInterruptionFilter
        return filter != NotificationManager.INTERRUPTION_FILTER_ALL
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
