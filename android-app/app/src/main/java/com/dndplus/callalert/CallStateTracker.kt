package com.dndplus.callalert

object CallStateTracker {

    @Volatile
    private var isRingingSessionActive = false

    @Volatile
    private var lastTriggerTimestampMs = 0L

    @Volatile
    private var lastSmsKey = ""

    @Volatile
    private var lastSmsTimestampMs = 0L

    private const val DUPLICATE_WINDOW_MS = 4000L
    private const val SMS_DUPLICATE_WINDOW_MS = 3000L

    @Synchronized
    fun tryStartRingingSession(): Boolean {
        val now = System.currentTimeMillis()
        if (isRingingSessionActive && (now - lastTriggerTimestampMs) < DUPLICATE_WINDOW_MS) {
            return false
        }
        isRingingSessionActive = true
        lastTriggerTimestampMs = now
        return true
    }

    @Synchronized
    fun resetSession() {
        isRingingSessionActive = false
        lastTriggerTimestampMs = 0L
    }

    @Synchronized
    fun tryStartSmsSession(sender: String?, body: String): Boolean {
        val now = System.currentTimeMillis()
        val key = "${sender.orEmpty()}|${body.hashCode()}"
        if (key == lastSmsKey && (now - lastSmsTimestampMs) < SMS_DUPLICATE_WINDOW_MS) {
            return false
        }
        lastSmsKey = key
        lastSmsTimestampMs = now
        return true
    }
}
