package com.dndplus.callalert

import android.Manifest
import android.annotation.SuppressLint
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.telephony.SubscriptionManager
import android.telephony.TelephonyManager
import androidx.core.content.ContextCompat
import java.util.concurrent.Executors

class CallReceiver : BroadcastReceiver() {

    companion object {
        private val executor = Executors.newSingleThreadExecutor()
    }

    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action != TelephonyManager.ACTION_PHONE_STATE_CHANGED) return

        val prefs = context.getSharedPreferences(MainActivity.PREFS_NAME, Context.MODE_PRIVATE)
        val isServiceEnabled = prefs.getBoolean(MainActivity.KEY_ENABLED, false)
        if (!isServiceEnabled) return

        val state = intent.getStringExtra(TelephonyManager.EXTRA_STATE) ?: return

        when (state) {
            TelephonyManager.EXTRA_STATE_RINGING -> {
                val hasNumberExtra = intent.hasExtra(TelephonyManager.EXTRA_INCOMING_NUMBER)
                if (!hasNumberExtra) {
                    CallLogStore.append(context, "RINGING [بدون شماره] رد شد (منتظر Broadcast دوم)")
                    return
                }

                val sim1Only = prefs.getBoolean(MainActivity.KEY_SIM1_ONLY, false)
                if (sim1Only && !isMatchingSimSlot(context, intent, targetSlotIndex = 0)) {
                    CallLogStore.append(context, "RINGING روی سیم‌کارت ۲ رد شد (فیلتر SIM 1)")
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
        val isDndEnabled = DndUtils.isDndEnabled(context)
        if (!isDndEnabled) {
            CallLogStore.append(context, "RINGING (${incomingNumber ?: "Private"}) -> DND غیرفعال بود")
            return
        }

        val isPrivateNumber = ContactUtils.isPrivateOrUnknownNumber(incomingNumber)
        val isSavedContact = if (isPrivateNumber) {
            false
        } else {
            ContactUtils.isSavedContact(context, incomingNumber)
        }

        if (isPrivateNumber || !isSavedContact) {
            val label = if (isPrivateNumber) "Private/Unknown" else incomingNumber.orEmpty()
            CallLogStore.append(context, "TRIGGER -> $label (DND=true, Saved=false)")
            CallAlertService.triggerAlert(context, incomingNumber ?: "شماره Private")
        } else {
            CallLogStore.append(context, "SILENT -> $incomingNumber (در مخاطبین ذخیره شده)")
        }
    }

    @SuppressLint("MissingPermission")
    @Suppress("SameParameterValue", "DEPRECATION")
    private fun isMatchingSimSlot(
        context: Context,
        intent: Intent,
        targetSlotIndex: Int
    ): Boolean {
        val extras = intent.extras ?: return true

        val directSlot = when {
            extras.containsKey("slot") -> extras.getInt("slot", -1)
            extras.containsKey("simId") -> extras.getInt("simId", -1)
            extras.containsKey("android.telephony.extra.SLOT_INDEX") ->
                extras.getInt("android.telephony.extra.SLOT_INDEX", -1)
            else -> -1
        }
        if (directSlot >= 0) {
            return directSlot == targetSlotIndex
        }

        val subId = when {
            extras.containsKey("subscription") -> extras.getInt("subscription", -1)
            extras.containsKey("android.telephony.extra.SUBSCRIPTION_INDEX") ->
                extras.getInt("android.telephony.extra.SUBSCRIPTION_INDEX", -1)
            else -> -1
        }
        if (subId >= 0 && Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP_MR1) {
            val hasPhonePerm = ContextCompat.checkSelfPermission(
                context,
                Manifest.permission.READ_PHONE_STATE
            ) == PackageManager.PERMISSION_GRANTED
            if (hasPhonePerm) {
                val subManager =
                    context.getSystemService(Context.TELEPHONY_SUBSCRIPTION_SERVICE) as SubscriptionManager
                val info = subManager.getActiveSubscriptionInfo(subId)
                if (info != null) {
                    return info.simSlotIndex == targetSlotIndex
                }
            }
        }
        return true
    }
}
