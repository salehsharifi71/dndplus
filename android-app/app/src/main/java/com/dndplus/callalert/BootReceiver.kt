package com.dndplus.callalert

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
