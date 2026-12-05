package com.dndplus.callalert

import android.content.Context
import android.content.res.Configuration
import androidx.appcompat.app.AppCompatDelegate
import java.util.Locale

object LocaleHelper {

    fun applySavedTheme(context: Context) {
        val mode = when (AppPrefs.getThemeMode(context)) {
            AppPrefs.THEME_LIGHT -> AppCompatDelegate.MODE_NIGHT_NO
            AppPrefs.THEME_DARK -> AppCompatDelegate.MODE_NIGHT_YES
            else -> AppCompatDelegate.MODE_NIGHT_FOLLOW_SYSTEM
        }
        AppCompatDelegate.setDefaultNightMode(mode)
    }

    fun wrap(context: Context): Context {
        val lang = AppPrefs.getAppLanguage(context)
        if (lang == AppPrefs.LANG_AUTO) return context
        val locale = Locale(lang)
        Locale.setDefault(locale)
        val config = Configuration(context.resources.configuration)
        config.setLocale(locale)
        config.setLayoutDirection(locale)
        return context.createConfigurationContext(config)
    }
}
