package com.dndplus.callalert

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.os.Build
import android.os.Bundle
import android.view.KeyEvent
import android.view.WindowManager
import android.widget.Button
import android.widget.TextView
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat

class IncomingAlertActivity : AppCompatActivity() {

    companion object {
        const val EXTRA_CALLER_TEXT = "extra_caller_text"
        const val EXTRA_BADGE_TEXT = "extra_badge_text"
        const val EXTRA_CATEGORY_TEXT = "extra_category_text"
        const val ACTION_CLOSE_ALERT_UI = "com.dndplus.callalert.CLOSE_ALERT_UI"

        @Volatile
        var isVisible: Boolean = false
    }

    private val closeReceiver = object : BroadcastReceiver() {
        override fun onReceive(context: Context, intent: Intent) {
            finish()
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
            setShowWhenLocked(true)
            setTurnScreenOn(true)
        }
        @Suppress("DEPRECATION")
        window.addFlags(
            WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED or
                WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON or
                WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON or
                WindowManager.LayoutParams.FLAG_ALLOW_LOCK_WHILE_SCREEN_ON
        )

        setContentView(R.layout.activity_incoming_alert)
        bindIntentData(intent)

        findViewById<Button>(R.id.btnDismissAlert).setOnClickListener {
            CallAlertService.stopAlert(this)
            finish()
        }

        val filter = IntentFilter(ACTION_CLOSE_ALERT_UI)
        ContextCompat.registerReceiver(
            this,
            closeReceiver,
            filter,
            ContextCompat.RECEIVER_NOT_EXPORTED
        )
    }

    private fun bindIntentData(intent: Intent) {
        val caller = intent.getStringExtra(EXTRA_CALLER_TEXT) ?: "شماره ناشناس"
        val badge = intent.getStringExtra(EXTRA_BADGE_TEXT) ?: "تماس ورودی در حالت خواب"
        val category = intent.getStringExtra(EXTRA_CATEGORY_TEXT) ?: "مطابق قوانین هشدار شما"

        findViewById<TextView>(R.id.tvAlertBadge).text = badge
        findViewById<TextView>(R.id.tvAlertCaller).text = caller
        findViewById<TextView>(R.id.tvAlertCategory).text = category

        findViewById<TextView>(R.id.tvDismissHint).text =
            if (AppPrefs.isHardwareKeyDismissEnabled(this)) {
                "برای قطع صدا کلید پاور، ولوم یا دکمه زیر را بزنید"
            } else {
                "برای قطع صدا دکمه زیر را لمس کنید"
            }
    }

    override fun onStart() {
        super.onStart()
        isVisible = true
    }

    override fun onStop() {
        isVisible = false
        super.onStop()
    }

    override fun dispatchKeyEvent(event: KeyEvent): Boolean {
        if (AppPrefs.isHardwareKeyDismissEnabled(this) && event.action == KeyEvent.ACTION_DOWN) {
            when (event.keyCode) {
                KeyEvent.KEYCODE_VOLUME_UP,
                KeyEvent.KEYCODE_VOLUME_DOWN,
                KeyEvent.KEYCODE_VOLUME_MUTE,
                KeyEvent.KEYCODE_HEADSETHOOK -> {
                    CallAlertService.stopAlert(this)
                    finish()
                    return true
                }
            }
        }
        return super.dispatchKeyEvent(event)
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        bindIntentData(intent)
    }

    override fun onDestroy() {
        isVisible = false
        try {
            unregisterReceiver(closeReceiver)
        } catch (_: Exception) {
        }
        super.onDestroy()
    }
}
