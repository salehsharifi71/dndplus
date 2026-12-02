package com.dndplus.callalert

import android.content.Context
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

object CallLogStore {
    private const val PREFS_LOG = "dnd_plus_logs"
    private const val KEY_LINES = "event_lines"
    private const val MAX_LINES = 15

    fun append(context: Context, message: String) {
        val time = SimpleDateFormat("HH:mm:ss", Locale.US).format(Date())
        val entry = "[$time] $message"
        val prefs = context.getSharedPreferences(PREFS_LOG, Context.MODE_PRIVATE)
        val existing = prefs.getString(KEY_LINES, "") ?: ""
        val lines = existing.split("\n").filter { it.isNotBlank() }.toMutableList()
        lines.add(0, entry)
        val trimmed = lines.take(MAX_LINES).joinToString("\n")
        prefs.edit().putString(KEY_LINES, trimmed).apply()
    }

    fun readAll(context: Context): String {
        val prefs = context.getSharedPreferences(PREFS_LOG, Context.MODE_PRIVATE)
        val text = prefs.getString(KEY_LINES, "") ?: ""
        return text.ifBlank { "هنوز تماسی ثبت نشده است." }
    }

    fun clear(context: Context) {
        context.getSharedPreferences(PREFS_LOG, Context.MODE_PRIVATE)
            .edit()
            .remove(KEY_LINES)
            .apply()
    }
}
