package com.dndplus.callalert

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Build
import java.util.Calendar

object ScheduleManager {
    const val ACTION_SLEEP_TIMER_END = "com.dndplus.callalert.ACTION_SLEEP_TIMER_END"
    const val ACTION_SCHEDULE_START = "com.dndplus.callalert.ACTION_SCHEDULE_START"
    const val ACTION_SCHEDULE_END = "com.dndplus.callalert.ACTION_SCHEDULE_END"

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
