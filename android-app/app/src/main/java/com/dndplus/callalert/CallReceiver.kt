package com.dndplus.callalert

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
                    CallLogStore.append(context, "RINGING [بدون شماره] رد شد (منتظر Broadcast دوم)")
                    return
                }

                if (!SimUtils.isMatchingSimFilter(context, intent)) {
                    val slot = SimUtils.resolveSimSlotIndex(context, intent)
                    val simLabel = if (slot != null) "سیم‌کارت ${slot + 1}" else "سیم‌کارت دیگر"
                    CallLogStore.append(context, "CALL SKIP -> $simLabel مطابق فیلتر انتخابی نبود")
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
            CallLogStore.append(context, "CALL SKIP (${incomingNumber ?: "Private"}) -> شرط DND برقرار نبود")
            return
        }

        val classification = ContactUtils.classifyCaller(context, incomingNumber)
        val shouldAlert = AppPrefs.isCallCategoryEnabled(context, classification.category)

        val displayCaller = when {
            !classification.displayName.isNullOrBlank() && !incomingNumber.isNullOrBlank() ->
                "${classification.displayName}\n$incomingNumber"
            !classification.displayName.isNullOrBlank() ->
                classification.displayName
            !incomingNumber.isNullOrBlank() ->
                incomingNumber
            else ->
                "شماره Private / مخفی"
        }

        val shortCaller = classification.displayName ?: incomingNumber ?: "Private"

        if (shouldAlert) {
            CallLogStore.append(context, "CALL ALARM -> $shortCaller [${classification.category.labelFa}]")
            CallAlertService.triggerCallAlert(context, displayCaller, classification.category.labelFa)
        } else {
            CallLogStore.append(context, "CALL SILENT -> $shortCaller [${classification.category.labelFa}]")
        }
    }
}
