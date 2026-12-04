package com.dndplus.callalert

import android.Manifest
import android.annotation.SuppressLint
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.telephony.SubscriptionManager
import androidx.core.content.ContextCompat

object SimUtils {

    @SuppressLint("MissingPermission")
    @Suppress("DEPRECATION")
    fun resolveSimSlotIndex(context: Context, intent: Intent): Int? {
        val extras = intent.extras ?: return null

        val directSlot = when {
            extras.containsKey("slot") -> extras.getInt("slot", -1)
            extras.containsKey("simId") -> extras.getInt("simId", -1)
            extras.containsKey("phone") -> extras.getInt("phone", -1)
            extras.containsKey("android.telephony.extra.SLOT_INDEX") ->
                extras.getInt("android.telephony.extra.SLOT_INDEX", -1)
            else -> -1
        }
        if (directSlot >= 0) {
            return directSlot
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
                    context.getSystemService(Context.TELEPHONY_SUBSCRIPTION_SERVICE) as? SubscriptionManager
                val info = subManager?.getActiveSubscriptionInfo(subId)
                if (info != null) {
                    return info.simSlotIndex
                }
            }
        }
        return null
    }

    fun isMatchingSimFilter(context: Context, intent: Intent): Boolean {
        val filter = AppPrefs.getSimFilter(context)
        if (filter == AppPrefs.SIM_ALL) return true
        val slotIndex = resolveSimSlotIndex(context, intent) ?: return true
        return when (filter) {
            AppPrefs.SIM_1_ONLY -> slotIndex == 0
            AppPrefs.SIM_2_ONLY -> slotIndex == 1
            else -> true
        }
    }
}
