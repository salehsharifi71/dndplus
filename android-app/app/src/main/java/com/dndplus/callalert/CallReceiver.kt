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
import android.util.Log
import androidx.core.content.ContextCompat
import java.util.concurrent.Executors

class CallReceiver : BroadcastReceiver() {

    companion object {
        private const val TAG = "DndPlusCallReceiver"
        private val executor = Executors.newSingleThreadExecutor()
    }

    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action != TelephonyManager.ACTION_PHONE_STATE_CHANGED) return

        val prefs = context.getSharedPreferences(MainActivity.PREFS_NAME, Context.MODE_PRIVATE)
        val isServiceEnabled = prefs.getBoolean(MainActivity.KEY_ENABLED, true)
        if (!isServiceEnabled) return

        val state = intent.getStringExtra(TelephonyManager.EXTRA_STATE) ?: return

        when (state) {
            TelephonyManager.EXTRA_STATE_RINGING -> {
                if (!intent.hasExtra(TelephonyManager.EXTRA_INCOMING_NUMBER)) {
                    Log.d(TAG, "Ignored legacy PHONE_STATE broadcast without EXTRA_INCOMING_NUMBER")
                    return
                }

                if (!isMatchingSimSlot(context, intent, targetSlotIndex = 0)) {
                    Log.d(TAG, "Call ignored: not on SIM 1")
                    return
                }

                if (!CallStateTracker.tryStartRingingSession()) {
                    Log.d(TAG, "Ignored duplicate RINGING broadcast within active session")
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
                AlertForegroundService.stop(context.applicationContext)
            }
        }
    }

    private fun handleIncomingCall(context: Context, incomingNumber: String?) {
        val isDndEnabled = DndUtils.isDndEnabled(context)
        if (!isDndEnabled) {
            Log.d(TAG, "DND is OFF (Allow All). Normal ringer handles call.")
            return
        }

        val isPrivateNumber = ContactUtils.isPrivateOrUnknownNumber(incomingNumber)
        val isSavedContact = if (isPrivateNumber) {
            false
        } else {
            ContactUtils.isSavedContact(context, incomingNumber)
        }

        if (isPrivateNumber || !isSavedContact) {
            Log.i(
                TAG,
                "Triggering DND alert -> isPrivate=$isPrivateNumber, isSaved=$isSavedContact"
            )
            AlertForegroundService.start(context, incomingNumber ?: "Private Number")
        } else {
            Log.d(TAG, "Caller is a saved contact during DND. Keeping silent.")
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
