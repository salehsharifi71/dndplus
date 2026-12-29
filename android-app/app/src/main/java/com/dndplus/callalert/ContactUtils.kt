package com.dndplus.callalert

import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import android.net.Uri
import android.provider.ContactsContract
import androidx.core.content.ContextCompat

enum class CallerCategory(val labelFa: String, val labelEn: String) {
    PRIVATE("شماره Private / مخفی", "Private / Hidden Number"),
    STARRED_CONTACT("مخاطب برگزیده", "Starred Contact"),
    SAVED_CONTACT("مخاطب ذخیره‌شده", "Saved Contact"),
    UNKNOWN_MOBILE("موبایل ناشناس", "Unknown Mobile"),
    UNKNOWN_LANDLINE("تلفن ثابت ناشناس", "Unknown Landline"),
    UNKNOWN_SERVICE("خدماتی / بین‌الملل", "Service / International");

    fun label(context: Context): String =
        if (AppPrefs.getAppLanguage(context) == AppPrefs.LANG_EN) labelEn else labelFa
}

data class CallerClassification(
    val category: CallerCategory,
    val displayName: String?
)

object ContactUtils {

    fun isPrivateOrUnknownNumber(rawNumber: String?): Boolean {
        if (rawNumber.isNullOrBlank()) return true
        val normalized = rawNumber.trim().lowercase()
        return normalized == "unknown" ||
            normalized == "private" ||
            normalized == "private number" ||
            normalized == "restricted" ||
            normalized == "anonymous" ||
            normalized == "blocked" ||
            normalized == "withheld" ||
            normalized == "-1" ||
            normalized == "-2"
    }

    fun normalizePhoneForMatch(rawNumber: String?): String {
        if (rawNumber.isNullOrBlank()) return ""
        val ascii = normalizePersianDigits(rawNumber.trim())
        val digits = ascii.filter { it.isDigit() }
        if (digits.isEmpty()) return ascii.lowercase()
        return when {
            digits.startsWith("0098") && digits.length >= 12 -> "0" + digits.substring(4)
            digits.startsWith("98") && digits.length >= 11 -> "0" + digits.substring(2)
            digits.startsWith("9") && digits.length == 10 && !digits.startsWith("909") -> "0$digits"
            else -> digits
        }
    }

    fun matchesNumberList(rawNumber: String?, entries: List<String>): Boolean {
        if (entries.isEmpty() || isPrivateOrUnknownNumber(rawNumber)) return false
        val normalizedCaller = normalizePhoneForMatch(rawNumber)
        if (normalizedCaller.isBlank()) return false

        return entries.any { entry ->
            val normEntry = normalizePhoneForMatch(entry)
            if (normEntry.length < 3) return@any false
            normalizedCaller == normEntry ||
                normalizedCaller.startsWith(normEntry) ||
                (normalizedCaller.length >= 10 && normEntry.length >= 10 &&
                    normalizedCaller.takeLast(10) == normEntry.takeLast(10))
        }
    }

    fun normalizeCallerForPrefixMatch(rawNumber: String?): String {
        if (rawNumber.isNullOrBlank()) return ""
        val ascii = normalizePersianDigits(rawNumber.trim())
        val hasPlus = ascii.startsWith("+")
        val digits = ascii.filter { it.isDigit() }
        if (digits.isEmpty()) return ""
        return when {
            hasPlus && digits.startsWith("98") && digits.length >= 3 -> "0" + digits.substring(2)
            digits.startsWith("0098") && digits.length >= 5 -> "0" + digits.substring(4)
            hasPlus -> "00$digits"
            digits.startsWith("00") -> digits
            digits.startsWith("98") && digits.length >= 11 -> "0" + digits.substring(2)
            digits.startsWith("9") && digits.length == 10 && !digits.startsWith("909") -> "0$digits"
            else -> digits
        }
    }

    fun normalizePrefixForMatch(rawPrefix: String?): String {
        if (rawPrefix.isNullOrBlank()) return ""
        val ascii = normalizePersianDigits(rawPrefix.trim())
        val hasPlus = ascii.startsWith("+")
        val digits = ascii.filter { it.isDigit() }
        if (digits.isEmpty()) return ""
        return when {
            hasPlus && digits.startsWith("98") && digits.length >= 3 -> "0" + digits.substring(2)
            digits.startsWith("0098") && digits.length >= 5 -> "0" + digits.substring(4)
            hasPlus -> "00$digits"
            digits.startsWith("00") -> digits
            digits.startsWith("98") && digits.length >= 11 -> "0" + digits.substring(2)
            else -> digits
        }
    }

    /**
     * Returns the longest matching normalized prefix from [prefixes] for [rawNumber], or null if none match.
     * Supports Iranian prefixes (0942, ۰۹۴۲, +98942, 0098942, 942) and international prefixes (+44, 0044).
     */
    fun findBestPrefixMatch(rawNumber: String?, prefixes: List<String>): String? {
        if (prefixes.isEmpty() || isPrivateOrUnknownNumber(rawNumber)) return null
        val normalizedCaller = normalizeCallerForPrefixMatch(rawNumber)
        if (normalizedCaller.isBlank()) return null

        var bestMatch: String? = null
        var bestEffectiveLen = -1

        for (rawPrefix in prefixes) {
            val normPrefix = normalizePrefixForMatch(rawPrefix)
            if (normPrefix.length < 2) continue

            val directMatch = normalizedCaller.startsWith(normPrefix)
            val missingZeroMobileMatch = !directMatch &&
                normPrefix.startsWith("9") &&
                normPrefix.length in 3..9 &&
                !normPrefix.startsWith("900") &&
                !normPrefix.startsWith("909") &&
                normalizedCaller.startsWith("0$normPrefix")

            if (directMatch || missingZeroMobileMatch) {
                val effective = if (directMatch) normPrefix else "0$normPrefix"
                if (effective.length > bestEffectiveLen) {
                    bestEffectiveLen = effective.length
                    bestMatch = effective
                }
            }
        }
        return bestMatch
    }

    fun classifyCaller(context: Context, rawNumber: String?): CallerClassification {
        if (isPrivateOrUnknownNumber(rawNumber)) {
            return CallerClassification(CallerCategory.PRIVATE, null)
        }

        val contactInfo = lookupContactInfo(context, rawNumber)
        if (contactInfo != null) {
            val category = if (contactInfo.starred) {
                CallerCategory.STARRED_CONTACT
            } else {
                CallerCategory.SAVED_CONTACT
            }
            return CallerClassification(category, contactInfo.name)
        }

        return CallerClassification(classifyUnknownNumber(rawNumber), null)
    }

    private data class ContactMatch(val name: String?, val starred: Boolean)

    private fun lookupContactInfo(context: Context, phoneNumber: String?): ContactMatch? {
        if (phoneNumber.isNullOrBlank()) return null

        val hasPermission = ContextCompat.checkSelfPermission(
            context,
            Manifest.permission.READ_CONTACTS
        ) == PackageManager.PERMISSION_GRANTED
        if (!hasPermission) return null

        val lookupUri: Uri = Uri.withAppendedPath(
            ContactsContract.PhoneLookup.CONTENT_FILTER_URI,
            Uri.encode(phoneNumber)
        )

        val projection = arrayOf(
            ContactsContract.PhoneLookup._ID,
            ContactsContract.PhoneLookup.DISPLAY_NAME,
            ContactsContract.PhoneLookup.STARRED
        )
        return try {
            context.contentResolver.query(lookupUri, projection, null, null, null)?.use { cursor ->
                var found = false
                var bestName: String? = null
                var isStarred = false
                while (cursor.moveToNext()) {
                    found = true
                    if (bestName.isNullOrBlank()) {
                        bestName = cursor.getString(1)
                    }
                    if (cursor.getInt(2) == 1) {
                        isStarred = true
                    }
                }
                if (found) ContactMatch(bestName, isStarred) else null
            }
        } catch (_: SecurityException) {
            null
        } catch (_: Exception) {
            null
        }
    }

    fun classifyUnknownNumber(rawNumber: String?): CallerCategory {
        if (isPrivateOrUnknownNumber(rawNumber)) return CallerCategory.PRIVATE

        val trimmed = normalizePersianDigits(rawNumber!!.trim())
        if (trimmed.any { it.isLetter() }) {
            return CallerCategory.UNKNOWN_SERVICE
        }

        val hasPlus = trimmed.startsWith("+")
        val digits = trimmed.filter { it.isDigit() }
        if (digits.isEmpty()) return CallerCategory.UNKNOWN_SERVICE

        val isForeignInternational = (hasPlus && !digits.startsWith("98")) ||
            (digits.startsWith("00") && !digits.startsWith("0098"))
        if (isForeignInternational) {
            return CallerCategory.UNKNOWN_SERVICE
        }

        val local = when {
            digits.startsWith("0098") && digits.length >= 12 -> "0" + digits.substring(4)
            digits.startsWith("98") && digits.length >= 11 -> "0" + digits.substring(2)
            else -> digits
        }

        if ((local.startsWith("09") && local.length in 10..11) ||
            (local.startsWith("9") && !local.startsWith("909") && local.length == 10)
        ) {
            return CallerCategory.UNKNOWN_MOBILE
        }

        if ((local.startsWith("0") && local.length >= 2 && local[1] in '1'..'8' && local.length in 9..11) ||
            (!local.startsWith("0") && !local.startsWith("1") && local.length in 7..8) ||
            (local.startsWith("909") && local.length == 10)
        ) {
            return CallerCategory.UNKNOWN_LANDLINE
        }

        return CallerCategory.UNKNOWN_SERVICE
    }

    private fun normalizePersianDigits(input: String): String {
        val sb = StringBuilder(input.length)
        for (ch in input) {
            when (ch) {
                in '۰'..'۹' -> sb.append(('0'.code + (ch.code - '۰'.code)).toChar())
                in '٠'..'٩' -> sb.append(('0'.code + (ch.code - '٠'.code)).toChar())
                else -> sb.append(ch)
            }
        }
        return sb.toString()
    }
}
