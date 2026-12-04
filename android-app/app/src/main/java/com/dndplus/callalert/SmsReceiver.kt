package com.dndplus.callalert

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.provider.Telephony
import java.util.concurrent.Executors

class SmsReceiver : BroadcastReceiver() {

    companion object {
        private val executor = Executors.newSingleThreadExecutor()
    }

    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action != Telephony.Sms.Intents.SMS_RECEIVED_ACTION) return
        if (!AppPrefs.isEnabled(context) || !AppPrefs.isSmsEnabled(context)) return

        if (!SimUtils.isMatchingSimFilter(context, intent)) {
            val slot = SimUtils.resolveSimSlotIndex(context, intent)
            val simLabel = if (slot != null) "سیم‌کارت ${slot + 1}" else "سیم‌کارت دیگر"
            CallLogStore.append(context, "SMS SKIP -> $simLabel مطابق فیلتر انتخابی نبود")
            return
        }

        val messages = try {
            Telephony.Sms.Intents.getMessagesFromIntent(intent)
        } catch (_: Exception) {
            null
        }
        if (messages.isNullOrEmpty()) return

        val sender = messages.firstOrNull()?.displayOriginatingAddress
            ?: messages.firstOrNull()?.originatingAddress
        val body = messages.joinToString(separator = "") { msg ->
            msg.displayMessageBody ?: msg.messageBody ?: ""
        }.trim()

        if (!CallStateTracker.tryStartSmsSession(sender, body)) {
            return
        }

        val pendingResult = goAsync()
        executor.execute {
            try {
                handleIncomingSms(context.applicationContext, sender, body)
            } finally {
                pendingResult.finish()
            }
        }
    }

    private fun handleIncomingSms(context: Context, sender: String?, body: String) {
        if (!DndUtils.isConditionMet(context)) {
            CallLogStore.append(context, "SMS SKIP (${sender ?: "ناشناس"}) -> شرط DND برقرار نبود")
            return
        }

        val classification = ContactUtils.classifyCaller(context, sender)
        val shouldNotify = AppPrefs.isSmsCategoryEnabled(context, classification.category)

        val displaySender = when {
            !classification.displayName.isNullOrBlank() && !sender.isNullOrBlank() ->
                "${classification.displayName} ($sender)"
            !classification.displayName.isNullOrBlank() ->
                classification.displayName
            !sender.isNullOrBlank() ->
                sender
            else ->
                "فرستنده ناشناس"
        }

        if (!shouldNotify) {
            CallLogStore.append(context, "SMS SILENT -> $displaySender [${classification.category.labelFa}]")
            return
        }

        val mode = AppPrefs.getSmsAlertMode(context)
        val isFullAlarm = mode == AppPrefs.SMS_MODE_ALARM
        val preview = body.take(120).ifBlank { "پیامک جدید دریافت شد" }

        CallLogStore.append(
            context,
            "SMS ${if (isFullAlarm) "ALARM" else "CHIME"} -> $displaySender [${classification.category.labelFa}]"
        )
        CallAlertService.triggerSmsAlert(
            context = context,
            senderDisplay = displaySender,
            categoryLabel = classification.category.labelFa,
            preview = preview,
            fullAlarm = isFullAlarm
        )
    }
}
