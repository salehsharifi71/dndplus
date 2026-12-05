package com.dndplus.callalert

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
