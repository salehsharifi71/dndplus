package com.dndplus.callalert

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
