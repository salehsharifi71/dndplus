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
                    CallLogStore.append(context, "RINGING [no extra] skipped")
                    return
                }

                if (!SimUtils.isMatchingSimFilter(context, intent)) {
                    val slot = SimUtils.resolveSimSlotIndex(context, intent)
                    val simLabel = if (slot != null) "SIM ${slot + 1}" else "Other SIM"
                    CallLogStore.append(context, "CALL SKIP -> $simLabel filtered out")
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
            CallLogStore.append(context, "CALL SKIP (${incomingNumber ?: "Private"}) -> DND scope not met")
            return
        }

        val isEn = AppPrefs.getAppLanguage(context) == AppPrefs.LANG_EN
        val classification = ContactUtils.classifyCaller(context, incomingNumber)
        val displayCaller = when {
            !classification.displayName.isNullOrBlank() && !incomingNumber.isNullOrBlank() ->
                "${classification.displayName}\n$incomingNumber"
            !classification.displayName.isNullOrBlank() ->
                classification.displayName
            !incomingNumber.isNullOrBlank() ->
                incomingNumber
            else ->
                if (isEn) "Private / Hidden Number" else "شماره Private / مخفی"
        }
        val shortCaller = classification.displayName ?: incomingNumber ?: "Private"

        // 1. Check Muted blocklist first
        if (ContactUtils.matchesNumberList(incomingNumber, AppPrefs.getMutedNumbers(context))) {
            CallLogStore.append(context, "CALL MUTED -> $shortCaller [Blocklist]")
            return
        }

        // 2. Always track repeat timestamps for non-private callers
        val repeatWindow = AppPrefs.getRepeatWindowMinutes(context)
        val isRepeatUrgent = RepeatCallerTracker.checkRepeatAndRecord(context, incomingNumber, repeatWindow)

        // 3. Check VIP whitelist (specific number overrides prefix rules)
        if (ContactUtils.matchesNumberList(incomingNumber, AppPrefs.getVipNumbers(context))) {
            val vipLabel = if (isEn) "VIP Whitelist" else "فهرست VIP"
            CallLogStore.append(context, "CALL ALARM -> $shortCaller [VIP]")
            CallAlertService.triggerCallAlert(context, displayCaller, vipLabel)
            return
        }

        // 4. Prefix rules (longest match wins; ties default to blocked for quiet sleep)
        val allowedPrefix = ContactUtils.findBestPrefixMatch(incomingNumber, AppPrefs.getAllowedPrefixes(context))
        val blockedPrefix = ContactUtils.findBestPrefixMatch(incomingNumber, AppPrefs.getBlockedPrefixes(context))
        if (blockedPrefix != null && (allowedPrefix == null || blockedPrefix.length >= allowedPrefix.length)) {
            CallLogStore.append(context, "CALL MUTED -> $shortCaller [Prefix $blockedPrefix]")
            return
        }
        if (allowedPrefix != null) {
            val prefixLabel = if (isEn) "Allowed Prefix ($allowedPrefix)" else "پیش‌شماره مجاز ($allowedPrefix)"
            CallLogStore.append(context, "CALL ALARM -> $shortCaller [Prefix $allowedPrefix]")
            CallAlertService.triggerCallAlert(context, displayCaller, prefixLabel)
            return
        }

        // 5. Category rules
        val categoryEnabled = AppPrefs.isCallCategoryEnabled(context, classification.category)
        if (categoryEnabled) {
            val catLabel = classification.category.label(context)
            CallLogStore.append(context, "CALL ALARM -> $shortCaller [$catLabel]")
            CallAlertService.triggerCallAlert(context, displayCaller, catLabel)
            return
        }

        // 6. Emergency Repeat Caller Bypass
        if (AppPrefs.isRepeatBypassEnabled(context) && isRepeatUrgent) {
            val repeatLabel = if (isEn) {
                "Repeated Urgent Call (${repeatWindow}m)"
            } else {
                "تماس تکراری اضطراری (${repeatWindow} دقیقه)"
            }
            CallLogStore.append(context, "CALL REPEAT BYPASS -> $shortCaller [${repeatWindow}m]")
            CallAlertService.triggerCallAlert(context, displayCaller, repeatLabel)
            return
        }

        CallLogStore.append(context, "CALL SILENT -> $shortCaller [${classification.category.label(context)}]")
    }
}
