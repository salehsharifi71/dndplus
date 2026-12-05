package com.dndplus.callalert

import android.content.Context

object RepeatCallerTracker {
    private const val PREFS_REPEAT = "dnd_plus_repeat_calls"
    private const val KEY_ENTRIES = "recent_entries"
    private const val MAX_RETAIN_MS = 35L * 60L * 1000L
    private const val MAX_ENTRIES = 25

    @Synchronized
    fun checkRepeatAndRecord(
        context: Context,
        rawNumber: String?,
        windowMinutes: Int
    ): Boolean {
        if (ContactUtils.isPrivateOrUnknownNumber(rawNumber)) return false
        val key = ContactUtils.normalizePhoneForMatch(rawNumber)
        if (key.length < 4) return false

        val now = System.currentTimeMillis()
        val windowMs = windowMinutes.coerceIn(1, 30) * 60L * 1000L

        val entries = loadEntries(context)
            .filter { (now - it.second) <= MAX_RETAIN_MS }
            .toMutableList()

        val wasCalledRecently = entries.any { (num, ts) ->
            num == key && (now - ts) in 4_000L..windowMs
        }

        entries.add(0, key to now)
        saveEntries(context, entries.take(MAX_ENTRIES))
        return wasCalledRecently
    }

    private fun loadEntries(context: Context): List<Pair<String, Long>> {
        val raw = context.applicationContext
            .getSharedPreferences(PREFS_REPEAT, Context.MODE_PRIVATE)
            .getString(KEY_ENTRIES, "")
            .orEmpty()
        if (raw.isBlank()) return emptyList()
        return raw.split("\n").mapNotNull { line ->
            val parts = line.split("|")
            if (parts.size != 2) null
            else {
                val ts = parts[1].toLongOrNull() ?: return@mapNotNull null
                parts[0] to ts
            }
        }
    }

    private fun saveEntries(context: Context, list: List<Pair<String, Long>>) {
        val serialized = list.joinToString("\n") { "${it.first}|${it.second}" }
        context.applicationContext
            .getSharedPreferences(PREFS_REPEAT, Context.MODE_PRIVATE)
            .edit()
            .putString(KEY_ENTRIES, serialized)
            .apply()
    }
}
