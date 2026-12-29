package com.dndplus.callalert

import android.Manifest
import android.app.Activity
import android.app.NotificationManager
import android.app.StatusBarManager
import android.app.TimePickerDialog
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.drawable.Icon
import android.media.RingtoneManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.OpenableColumns
import android.provider.Settings
import android.text.InputType
import android.view.View
import android.widget.Button
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.SeekBar
import android.widget.TextView
import android.widget.Toast
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AlertDialog
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import androidx.core.content.IntentCompat
import com.google.android.material.button.MaterialButton
import com.google.android.material.button.MaterialButtonToggleGroup
import com.google.android.material.switchmaterial.SwitchMaterial
import java.util.Calendar
import java.util.Locale
import kotlin.math.ceil

class MainActivity : AppCompatActivity() {

    private lateinit var btnLangToggle: MaterialButton
    private lateinit var btnThemeToggle: MaterialButton
    private lateinit var tvDndBadge: TextView

    // Profiles
    private lateinit var toggleProfile: MaterialButtonToggleGroup
    private lateinit var tvProfileDesc: TextView

    // Master & Schedule
    private lateinit var tvServiceTitle: TextView
    private lateinit var tvServiceSub: TextView
    private lateinit var switchEnable: SwitchMaterial
    private lateinit var switchSyncDnd: SwitchMaterial
    private lateinit var toggleSimFilter: MaterialButtonToggleGroup
    private lateinit var toggleDndScope: MaterialButtonToggleGroup
    private lateinit var tvDndScopeDesc: TextView
    private lateinit var tvTimerStatus: TextView
    private lateinit var toggleSleepTimer: MaterialButtonToggleGroup
    private lateinit var switchScheduleEnabled: SwitchMaterial
    private lateinit var layoutScheduleOptions: LinearLayout
    private lateinit var btnScheduleStart: MaterialButton
    private lateinit var btnScheduleEnd: MaterialButton
    private lateinit var toggleScheduleDays: MaterialButtonToggleGroup

    // Call filters, repeat bypass & exceptions
    private lateinit var switchCallEnabled: SwitchMaterial
    private lateinit var layoutCallOptions: LinearLayout
    private lateinit var switchCallPrivate: SwitchMaterial
    private lateinit var switchCallUnknownMobile: SwitchMaterial
    private lateinit var switchCallUnknownLandline: SwitchMaterial
    private lateinit var switchCallUnknownService: SwitchMaterial
    private lateinit var switchCallStarred: SwitchMaterial
    private lateinit var switchCallSaved: SwitchMaterial
    private lateinit var switchRepeatBypass: SwitchMaterial
    private lateinit var layoutRepeatWindow: LinearLayout
    private lateinit var toggleRepeatWindow: MaterialButtonToggleGroup
    private lateinit var tvExceptionsSummary: TextView
    private lateinit var tvPrefixSummary: TextView

    // Audio & Behavior
    private lateinit var tvSoundPath: TextView
    private lateinit var switchAutoVolume: SwitchMaterial
    private lateinit var layoutVolumeSliders: LinearLayout
    private lateinit var tvSleepVolumeValue: TextView
    private lateinit var seekSleepVolume: SeekBar
    private lateinit var tvAwakeVolumeValue: TextView
    private lateinit var seekAwakeVolume: SeekBar
    private lateinit var switchFadeIn: SwitchMaterial
    private lateinit var tvAlarmDurationValue: TextView
    private lateinit var seekAlarmDuration: SeekBar
    private lateinit var switchWakeScreen: SwitchMaterial
    private lateinit var switchVibrate: SwitchMaterial
    private lateinit var switchHardwareDismiss: SwitchMaterial

    // Permissions & Log
    private lateinit var tvPermRuntimeStatus: TextView
    private lateinit var badgeRuntimePerms: TextView
    private lateinit var tvPermDndPolicyStatus: TextView
    private lateinit var badgeDndPolicyPerm: TextView
    private lateinit var tvPermOverlayStatus: TextView
    private lateinit var badgeOverlayPerm: TextView
    private lateinit var tvPermFullScreenStatus: TextView
    private lateinit var badgeFullScreenPerm: TextView
    private lateinit var dividerFullScreenPerm: View
    private lateinit var rowFullScreenPerm: LinearLayout
    private lateinit var tvEventLog: TextView

    private var suppressMasterSwitchListener = false
    private var suppressControlSync = false

    private val dayButtonsMap by lazy {
        mapOf(
            R.id.btnDaySat to Calendar.SATURDAY,
            R.id.btnDaySun to Calendar.SUNDAY,
            R.id.btnDayMon to Calendar.MONDAY,
            R.id.btnDayTue to Calendar.TUESDAY,
            R.id.btnDayWed to Calendar.WEDNESDAY,
            R.id.btnDayThu to Calendar.THURSDAY,
            R.id.btnDayFri to Calendar.FRIDAY
        )
    }

    private val permissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestMultiplePermissions()
    ) {
        updateStatusUi()
        if (switchEnable.isChecked) {
            CallAlertService.startMonitor(this)
        }
    }

    private val ringtonePickerLauncher = registerForActivityResult(
        ActivityResultContracts.StartActivityForResult()
    ) { result ->
        if (result.resultCode != Activity.RESULT_OK) return@registerForActivityResult
        val data = result.data ?: return@registerForActivityResult
        val pickedUri = IntentCompat.getParcelableExtra(
            data,
            RingtoneManager.EXTRA_RINGTONE_PICKED_URI,
            Uri::class.java
        )
        val prefs = AppPrefs.prefs(this)
        if (pickedUri != null) {
            val title = try {
                RingtoneManager.getRingtone(this, pickedUri)?.getTitle(this)
            } catch (_: Exception) {
                null
            } ?: resolveFileName(pickedUri) ?: tr("زنگ انتخاب‌شده", "Selected Ringtone")

            prefs.edit()
                .putString(AppPrefs.KEY_SOUND_URI, pickedUri.toString())
                .putString(AppPrefs.KEY_SOUND_NAME, title)
                .apply()
            Toast.makeText(this, tr("صدای آلارم ذخیره شد: $title", "Saved sound: $title"), Toast.LENGTH_SHORT).show()
        } else {
            prefs.edit()
                .remove(AppPrefs.KEY_SOUND_URI)
                .remove(AppPrefs.KEY_SOUND_NAME)
                .apply()
        }
        updateStatusUi()
    }

    private val pickAudioLauncher = registerForActivityResult(
        ActivityResultContracts.OpenDocument()
    ) { uri: Uri? ->
        if (uri != null) {
            try {
                contentResolver.takePersistableUriPermission(
                    uri,
                    Intent.FLAG_GRANT_READ_URI_PERMISSION
                )
            } catch (_: SecurityException) {
            }
            val displayName = resolveFileName(uri) ?: tr("فایل صوتی انتخاب‌شده", "Custom Audio")
            AppPrefs.prefs(this)
                .edit()
                .putString(AppPrefs.KEY_SOUND_URI, uri.toString())
                .putString(AppPrefs.KEY_SOUND_NAME, displayName)
                .apply()
            Toast.makeText(this, tr("فایل صوتی ذخیره شد", "Audio file saved"), Toast.LENGTH_SHORT).show()
            updateStatusUi()
        }
    }

    override fun attachBaseContext(newBase: Context) {
        super.attachBaseContext(LocaleHelper.wrap(newBase))
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        LocaleHelper.applySavedTheme(this)
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main)

        bindViews()
        syncControlsFromPrefs()
        bindListeners()
        updateStatusUi()
    }

    private fun isEn(): Boolean = AppPrefs.getAppLanguage(this) == AppPrefs.LANG_EN

    private fun tr(fa: String, en: String): String = if (isEn()) en else fa

    private fun bindViews() {
        btnLangToggle = findViewById(R.id.btnLangToggle)
        btnThemeToggle = findViewById(R.id.btnThemeToggle)
        tvDndBadge = findViewById(R.id.tvDndBadge)

        toggleProfile = findViewById(R.id.toggleProfile)
        tvProfileDesc = findViewById(R.id.tvProfileDesc)

        tvServiceTitle = findViewById(R.id.tvServiceTitle)
        tvServiceSub = findViewById(R.id.tvServiceSub)
        switchEnable = findViewById(R.id.switchEnable)
        switchSyncDnd = findViewById(R.id.switchSyncDnd)
        toggleSimFilter = findViewById(R.id.toggleSimFilter)
        toggleDndScope = findViewById(R.id.toggleDndScope)
        tvDndScopeDesc = findViewById(R.id.tvDndScopeDesc)
        tvTimerStatus = findViewById(R.id.tvTimerStatus)
        toggleSleepTimer = findViewById(R.id.toggleSleepTimer)
        switchScheduleEnabled = findViewById(R.id.switchScheduleEnabled)
        layoutScheduleOptions = findViewById(R.id.layoutScheduleOptions)
        btnScheduleStart = findViewById(R.id.btnScheduleStart)
        btnScheduleEnd = findViewById(R.id.btnScheduleEnd)
        toggleScheduleDays = findViewById(R.id.toggleScheduleDays)

        switchCallEnabled = findViewById(R.id.switchCallEnabled)
        layoutCallOptions = findViewById(R.id.layoutCallOptions)
        switchCallPrivate = findViewById(R.id.switchCallPrivate)
        switchCallUnknownMobile = findViewById(R.id.switchCallUnknownMobile)
        switchCallUnknownLandline = findViewById(R.id.switchCallUnknownLandline)
        switchCallUnknownService = findViewById(R.id.switchCallUnknownService)
        switchCallStarred = findViewById(R.id.switchCallStarred)
        switchCallSaved = findViewById(R.id.switchCallSaved)
        switchRepeatBypass = findViewById(R.id.switchRepeatBypass)
        layoutRepeatWindow = findViewById(R.id.layoutRepeatWindow)
        toggleRepeatWindow = findViewById(R.id.toggleRepeatWindow)
        tvExceptionsSummary = findViewById(R.id.tvExceptionsSummary)
        tvPrefixSummary = findViewById(R.id.tvPrefixSummary)

        tvSoundPath = findViewById(R.id.tvSoundPath)
        switchAutoVolume = findViewById(R.id.switchAutoVolume)
        layoutVolumeSliders = findViewById(R.id.layoutVolumeSliders)
        tvSleepVolumeValue = findViewById(R.id.tvSleepVolumeValue)
        seekSleepVolume = findViewById(R.id.seekSleepVolume)
        tvAwakeVolumeValue = findViewById(R.id.tvAwakeVolumeValue)
        seekAwakeVolume = findViewById(R.id.seekAwakeVolume)
        switchFadeIn = findViewById(R.id.switchFadeIn)
        tvAlarmDurationValue = findViewById(R.id.tvAlarmDurationValue)
        seekAlarmDuration = findViewById(R.id.seekAlarmDuration)
        switchWakeScreen = findViewById(R.id.switchWakeScreen)
        switchVibrate = findViewById(R.id.switchVibrate)
        switchHardwareDismiss = findViewById(R.id.switchHardwareDismiss)

        tvPermRuntimeStatus = findViewById(R.id.tvPermRuntimeStatus)
        badgeRuntimePerms = findViewById(R.id.badgeRuntimePerms)
        tvPermDndPolicyStatus = findViewById(R.id.tvPermDndPolicyStatus)
        badgeDndPolicyPerm = findViewById(R.id.badgeDndPolicyPerm)
        tvPermOverlayStatus = findViewById(R.id.tvPermOverlayStatus)
        badgeOverlayPerm = findViewById(R.id.badgeOverlayPerm)
        tvPermFullScreenStatus = findViewById(R.id.tvPermFullScreenStatus)
        badgeFullScreenPerm = findViewById(R.id.badgeFullScreenPerm)
        dividerFullScreenPerm = findViewById(R.id.dividerFullScreenPerm)
        rowFullScreenPerm = findViewById(R.id.rowFullScreenPerm)
        tvEventLog = findViewById(R.id.tvEventLog)
    }

    private fun syncControlsFromPrefs() {
        suppressControlSync = true
        val prefs = AppPrefs.prefs(this)
        val isEnabled = AppPrefs.isEnabled(this)

        switchEnable.isChecked = isEnabled
        switchSyncDnd.isChecked = AppPrefs.isSyncSystemDnd(this)

        when (AppPrefs.getActiveProfile(this)) {
            AppPrefs.PROFILE_NIGHT -> toggleProfile.check(R.id.btnProfileNight)
            AppPrefs.PROFILE_NAP -> toggleProfile.check(R.id.btnProfileNap)
            AppPrefs.PROFILE_MEETING -> toggleProfile.check(R.id.btnProfileMeeting)
            else -> toggleProfile.clearChecked()
        }
        updateProfileDesc()

        val simCheckId = when (AppPrefs.getSimFilter(this)) {
            AppPrefs.SIM_1_ONLY -> R.id.btnSim1
            AppPrefs.SIM_2_ONLY -> R.id.btnSim2
            else -> R.id.btnSimAll
        }
        toggleSimFilter.check(simCheckId)

        val dndScope = AppPrefs.getDndScope(this)
        val dndCheckId = when (dndScope) {
            AppPrefs.DND_SCOPE_PRIORITY_ALARMS -> R.id.btnDndPriority
            AppPrefs.DND_SCOPE_ALWAYS -> R.id.btnDndAlways
            else -> R.id.btnDndAny
        }
        toggleDndScope.check(dndCheckId)
        updateDndScopeDescription(dndScope)

        val schedEnabled = AppPrefs.isScheduleEnabled(this)
        switchScheduleEnabled.isChecked = schedEnabled
        layoutScheduleOptions.visibility = if (schedEnabled) View.VISIBLE else View.GONE
        updateScheduleButtonsText()
        val enabledDays = AppPrefs.getScheduleDays(this)
        for ((btnId, calDay) in dayButtonsMap) {
            if (enabledDays.contains(calDay)) {
                toggleScheduleDays.check(btnId)
            } else {
                toggleScheduleDays.uncheck(btnId)
            }
        }

        val callEnabled = AppPrefs.isCallEnabled(this)
        switchCallEnabled.isChecked = callEnabled
        layoutCallOptions.visibility = if (callEnabled) View.VISIBLE else View.GONE
        switchCallPrivate.isChecked = prefs.getBoolean(AppPrefs.KEY_CALL_PRIVATE, true)
        switchCallUnknownMobile.isChecked = prefs.getBoolean(AppPrefs.KEY_CALL_UNKNOWN_MOBILE, true)
        switchCallUnknownLandline.isChecked = prefs.getBoolean(AppPrefs.KEY_CALL_UNKNOWN_LANDLINE, true)
        switchCallUnknownService.isChecked = prefs.getBoolean(AppPrefs.KEY_CALL_UNKNOWN_SERVICE, true)
        switchCallStarred.isChecked = prefs.getBoolean(AppPrefs.KEY_CALL_STARRED_CONTACTS, false)
        switchCallSaved.isChecked = prefs.getBoolean(AppPrefs.KEY_CALL_SAVED_CONTACTS, false)

        val repeatOn = AppPrefs.isRepeatBypassEnabled(this)
        switchRepeatBypass.isChecked = repeatOn
        layoutRepeatWindow.visibility = if (repeatOn) View.VISIBLE else View.GONE
        when (AppPrefs.getRepeatWindowMinutes(this)) {
            3 -> toggleRepeatWindow.check(R.id.btnRepeat3)
            10 -> toggleRepeatWindow.check(R.id.btnRepeat10)
            else -> toggleRepeatWindow.check(R.id.btnRepeat5)
        }

        val autoVol = AppPrefs.isAutoRingVolume(this)
        val sleepVol = AppPrefs.getSleepVolumePercent(this)
        val awakeVol = AppPrefs.getAwakeVolumePercent(this)
        switchAutoVolume.isChecked = autoVol
        seekSleepVolume.progress = sleepVol - 10
        seekAwakeVolume.progress = awakeVol - 10
        tvSleepVolumeValue.text = "${sleepVol}%"
        tvAwakeVolumeValue.text = "${awakeVol}%"
        layoutVolumeSliders.visibility = if (autoVol) View.VISIBLE else View.GONE

        switchFadeIn.isChecked = AppPrefs.isFadeInEnabled(this)

        val durationSec = AppPrefs.getAlarmDurationSec(this)
        seekAlarmDuration.progress = ((durationSec - 10) / 5).coerceIn(0, 22)
        tvAlarmDurationValue.text = getString(R.string.seconds_unit, durationSec)

        switchWakeScreen.isChecked = AppPrefs.isWakeScreenEnabled(this)
        switchVibrate.isChecked = AppPrefs.isAlertVibrateEnabled(this)
        switchHardwareDismiss.isChecked = AppPrefs.isHardwareKeyDismissEnabled(this)

        if (isEnabled) {
            CallAlertService.startMonitor(this)
        } else {
            CallAlertService.stopMonitor(this)
        }
        suppressControlSync = false
    }

    private fun bindListeners() {
        val prefs = AppPrefs.prefs(this)

        btnLangToggle.setOnClickListener {
            val next = if (AppPrefs.getAppLanguage(this) == AppPrefs.LANG_EN) {
                AppPrefs.LANG_FA
            } else {
                AppPrefs.LANG_EN
            }
            prefs.edit().putString(AppPrefs.KEY_APP_LANG, next).apply()
            recreate()
        }

        btnThemeToggle.setOnClickListener {
            val next = when (AppPrefs.getThemeMode(this)) {
                AppPrefs.THEME_SYSTEM -> AppPrefs.THEME_DARK
                AppPrefs.THEME_DARK -> AppPrefs.THEME_LIGHT
                else -> AppPrefs.THEME_SYSTEM
            }
            prefs.edit().putString(AppPrefs.KEY_THEME_MODE, next).apply()
            LocaleHelper.applySavedTheme(this)
            updateThemeButtonLabel()
        }

        toggleProfile.addOnButtonCheckedListener { _, checkedId, isChecked ->
            if (suppressControlSync || !isChecked) return@addOnButtonCheckedListener
            val profile = when (checkedId) {
                R.id.btnProfileNight -> AppPrefs.PROFILE_NIGHT
                R.id.btnProfileNap -> AppPrefs.PROFILE_NAP
                R.id.btnProfileMeeting -> AppPrefs.PROFILE_MEETING
                else -> return@addOnButtonCheckedListener
            }
            AppPrefs.applyProfile(this, profile)
            if (profile == AppPrefs.PROFILE_NAP) {
                ScheduleManager.startSleepTimer(this, 60)
                DndUtils.applySleepMode(this, enableSleep = true)
                DndPlusTileService.requestSync(this)
            }
            syncControlsFromPrefs()
            requestMissingPermissionsIfNeeded()
            updateStatusUi()
        }

        switchEnable.setOnCheckedChangeListener { _, isChecked ->
            if (suppressMasterSwitchListener || suppressControlSync) return@setOnCheckedChangeListener
            if (isChecked) {
                requestMissingPermissionsIfNeeded()
            }
            val ok = DndUtils.applySleepMode(this, enableSleep = isChecked)
            if (!ok && isChecked) {
                Toast.makeText(
                    this,
                    tr(
                        "برای تغییر خودکار DND، مجوز تغییر DND را در پایین صفحه تایید کنید",
                        "Grant DND access below to toggle Do Not Disturb automatically"
                    ),
                    Toast.LENGTH_LONG
                ).show()
            }
            DndPlusTileService.requestSync(this)
            updateStatusUi()
        }

        switchSyncDnd.setOnCheckedChangeListener { _, isChecked ->
            if (suppressControlSync) return@setOnCheckedChangeListener
            markProfileCustom()
            prefs.edit().putBoolean(AppPrefs.KEY_SYNC_SYSTEM_DND, isChecked).apply()
            if (isChecked && !DndUtils.hasDndPolicyAccess(this)) {
                startActivity(Intent(Settings.ACTION_NOTIFICATION_POLICY_ACCESS_SETTINGS))
            }
        }

        toggleSimFilter.addOnButtonCheckedListener { _, checkedId, isChecked ->
            if (suppressControlSync || !isChecked) return@addOnButtonCheckedListener
            val value = when (checkedId) {
                R.id.btnSim1 -> AppPrefs.SIM_1_ONLY
                R.id.btnSim2 -> AppPrefs.SIM_2_ONLY
                else -> AppPrefs.SIM_ALL
            }
            prefs.edit().putString(AppPrefs.KEY_SIM_FILTER, value).apply()
            updateStatusUi()
        }

        toggleDndScope.addOnButtonCheckedListener { _, checkedId, isChecked ->
            if (suppressControlSync || !isChecked) return@addOnButtonCheckedListener
            markProfileCustom()
            val scope = when (checkedId) {
                R.id.btnDndPriority -> AppPrefs.DND_SCOPE_PRIORITY_ALARMS
                R.id.btnDndAlways -> AppPrefs.DND_SCOPE_ALWAYS
                else -> AppPrefs.DND_SCOPE_NOT_ALLOW_ALL
            }
            prefs.edit().putString(AppPrefs.KEY_DND_SCOPE, scope).apply()
            updateDndScopeDescription(scope)
        }

        toggleSleepTimer.addOnButtonCheckedListener { _, checkedId, isChecked ->
            if (suppressControlSync || !isChecked) return@addOnButtonCheckedListener
            val minutes = when (checkedId) {
                R.id.btnTimer30 -> 30
                R.id.btnTimer60 -> 60
                R.id.btnTimer120 -> 120
                else -> 0
            }
            if (minutes > 0) {
                ScheduleManager.startSleepTimer(this, minutes)
                if (!AppPrefs.isEnabled(this)) {
                    suppressMasterSwitchListener = true
                    switchEnable.isChecked = true
                    suppressMasterSwitchListener = false
                    DndUtils.applySleepMode(this, enableSleep = true)
                    DndPlusTileService.requestSync(this)
                }
            } else {
                ScheduleManager.cancelSleepTimer(this)
            }
            updateStatusUi()
        }

        switchScheduleEnabled.setOnCheckedChangeListener { _, isChecked ->
            if (suppressControlSync) return@setOnCheckedChangeListener
            prefs.edit().putBoolean(AppPrefs.KEY_SCHEDULE_ENABLED, isChecked).apply()
            layoutScheduleOptions.visibility = if (isChecked) View.VISIBLE else View.GONE
            ScheduleManager.rescheduleNightlySchedule(this)
        }

        btnScheduleStart.setOnClickListener {
            val cur = AppPrefs.getScheduleStartMin(this)
            TimePickerDialog(this, { _, hour, minute ->
                prefs.edit().putInt(AppPrefs.KEY_SCHEDULE_START_MIN, hour * 60 + minute).apply()
                updateScheduleButtonsText()
                ScheduleManager.rescheduleNightlySchedule(this)
            }, cur / 60, cur % 60, true).show()
        }

        btnScheduleEnd.setOnClickListener {
            val cur = AppPrefs.getScheduleEndMin(this)
            TimePickerDialog(this, { _, hour, minute ->
                prefs.edit().putInt(AppPrefs.KEY_SCHEDULE_END_MIN, hour * 60 + minute).apply()
                updateScheduleButtonsText()
                ScheduleManager.rescheduleNightlySchedule(this)
            }, cur / 60, cur % 60, true).show()
        }

        toggleScheduleDays.addOnButtonCheckedListener { _, _, _ ->
            if (suppressControlSync) return@addOnButtonCheckedListener
            val checkedIds = toggleScheduleDays.checkedButtonIds
            val days = checkedIds.mapNotNull { dayButtonsMap[it] }.toSet()
            AppPrefs.setScheduleDays(this, days)
            ScheduleManager.rescheduleNightlySchedule(this)
        }

        switchCallEnabled.setOnCheckedChangeListener { _, isChecked ->
            if (suppressControlSync) return@setOnCheckedChangeListener
            markProfileCustom()
            prefs.edit().putBoolean(AppPrefs.KEY_CALL_ENABLED, isChecked).apply()
            layoutCallOptions.visibility = if (isChecked) View.VISIBLE else View.GONE
            if (isChecked) requestMissingPermissionsIfNeeded()
            updateStatusUi()
        }

        bindPrefSwitch(switchCallPrivate, AppPrefs.KEY_CALL_PRIVATE, checkContacts = true)
        bindPrefSwitch(switchCallUnknownMobile, AppPrefs.KEY_CALL_UNKNOWN_MOBILE, checkContacts = true)
        bindPrefSwitch(switchCallUnknownLandline, AppPrefs.KEY_CALL_UNKNOWN_LANDLINE, checkContacts = true)
        bindPrefSwitch(switchCallUnknownService, AppPrefs.KEY_CALL_UNKNOWN_SERVICE, checkContacts = true)
        bindPrefSwitch(switchCallStarred, AppPrefs.KEY_CALL_STARRED_CONTACTS, checkContacts = true)
        switchCallSaved.setOnCheckedChangeListener { _, isChecked ->
            if (suppressControlSync) return@setOnCheckedChangeListener
            markProfileCustom()
            prefs.edit().putBoolean(AppPrefs.KEY_CALL_SAVED_CONTACTS, isChecked).apply()
            if (isChecked && !switchCallStarred.isChecked) {
                switchCallStarred.isChecked = true
            }
            requestMissingPermissionsIfNeeded()
            updateStatusUi()
        }

        switchRepeatBypass.setOnCheckedChangeListener { _, isChecked ->
            if (suppressControlSync) return@setOnCheckedChangeListener
            markProfileCustom()
            prefs.edit().putBoolean(AppPrefs.KEY_REPEAT_BYPASS_ENABLED, isChecked).apply()
            layoutRepeatWindow.visibility = if (isChecked) View.VISIBLE else View.GONE
        }

        toggleRepeatWindow.addOnButtonCheckedListener { _, checkedId, isChecked ->
            if (suppressControlSync || !isChecked) return@addOnButtonCheckedListener
            val min = when (checkedId) {
                R.id.btnRepeat3 -> 3
                R.id.btnRepeat10 -> 10
                else -> 5
            }
            prefs.edit().putInt(AppPrefs.KEY_REPEAT_WINDOW_MIN, min).apply()
        }

        findViewById<Button>(R.id.btnManageExceptions).setOnClickListener {
            showExceptionsChoiceDialog()
        }

        findViewById<Button>(R.id.btnBlockedPrefixes).setOnClickListener {
            showPrefixListEditorDialog(isAllowed = false)
        }

        findViewById<Button>(R.id.btnAllowedPrefixes).setOnClickListener {
            showPrefixListEditorDialog(isAllowed = true)
        }

        switchAutoVolume.setOnCheckedChangeListener { _, isChecked ->
            if (suppressControlSync) return@setOnCheckedChangeListener
            markProfileCustom()
            prefs.edit().putBoolean(AppPrefs.KEY_AUTO_RING_VOLUME, isChecked).apply()
            layoutVolumeSliders.visibility = if (isChecked) View.VISIBLE else View.GONE
            if (isChecked && !DndUtils.hasDndPolicyAccess(this)) {
                Toast.makeText(
                    this,
                    tr(
                        "برای تغییر خودکار صدای زنگ گوشی، مجوز تغییر DND لازم است",
                        "DND permission is required to auto-adjust ring volume"
                    ),
                    Toast.LENGTH_LONG
                ).show()
            }
        }

        seekSleepVolume.setOnSeekBarChangeListener(object : SeekBar.OnSeekBarChangeListener {
            override fun onProgressChanged(seekBar: SeekBar?, progress: Int, fromUser: Boolean) {
                val pct = (progress + 10).coerceIn(10, 100)
                tvSleepVolumeValue.text = "${pct}%"
                if (fromUser) {
                    markProfileCustom()
                    prefs.edit().putInt(AppPrefs.KEY_SLEEP_VOLUME_PERCENT, pct).apply()
                }
            }

            override fun onStartTrackingTouch(seekBar: SeekBar?) {}

            override fun onStopTrackingTouch(seekBar: SeekBar?) {
                val pct = ((seekBar?.progress ?: 30) + 10).coerceIn(10, 100)
                prefs.edit().putInt(AppPrefs.KEY_SLEEP_VOLUME_PERCENT, pct).apply()
                if (AppPrefs.isEnabled(this@MainActivity) && AppPrefs.isAutoRingVolume(this@MainActivity)) {
                    DndUtils.setRingVolumePercent(this@MainActivity, pct)
                }
            }
        })

        seekAwakeVolume.setOnSeekBarChangeListener(object : SeekBar.OnSeekBarChangeListener {
            override fun onProgressChanged(seekBar: SeekBar?, progress: Int, fromUser: Boolean) {
                val pct = (progress + 10).coerceIn(10, 100)
                tvAwakeVolumeValue.text = "${pct}%"
                if (fromUser) {
                    markProfileCustom()
                    prefs.edit().putInt(AppPrefs.KEY_AWAKE_VOLUME_PERCENT, pct).apply()
                }
            }

            override fun onStartTrackingTouch(seekBar: SeekBar?) {}
            override fun onStopTrackingTouch(seekBar: SeekBar?) {}
        })

        switchFadeIn.setOnCheckedChangeListener { _, isChecked ->
            if (suppressControlSync) return@setOnCheckedChangeListener
            markProfileCustom()
            prefs.edit().putBoolean(AppPrefs.KEY_FADE_IN_ENABLED, isChecked).apply()
        }

        seekAlarmDuration.setOnSeekBarChangeListener(object : SeekBar.OnSeekBarChangeListener {
            override fun onProgressChanged(seekBar: SeekBar?, progress: Int, fromUser: Boolean) {
                val sec = (10 + progress * 5).coerceIn(10, 120)
                tvAlarmDurationValue.text = getString(R.string.seconds_unit, sec)
                if (fromUser) {
                    markProfileCustom()
                    prefs.edit().putInt(AppPrefs.KEY_ALARM_DURATION_SEC, sec).apply()
                }
            }

            override fun onStartTrackingTouch(seekBar: SeekBar?) {}
            override fun onStopTrackingTouch(seekBar: SeekBar?) {}
        })

        switchWakeScreen.setOnCheckedChangeListener { _, isChecked ->
            if (suppressControlSync) return@setOnCheckedChangeListener
            markProfileCustom()
            prefs.edit().putBoolean(AppPrefs.KEY_WAKE_SCREEN, isChecked).apply()
        }
        switchVibrate.setOnCheckedChangeListener { _, isChecked ->
            if (suppressControlSync) return@setOnCheckedChangeListener
            markProfileCustom()
            prefs.edit().putBoolean(AppPrefs.KEY_ALERT_VIBRATE, isChecked).apply()
        }
        switchHardwareDismiss.setOnCheckedChangeListener { _, isChecked ->
            if (suppressControlSync) return@setOnCheckedChangeListener
            prefs.edit().putBoolean(AppPrefs.KEY_HARDWARE_KEY_DISMISS, isChecked).apply()
        }

        findViewById<Button>(R.id.btnAddQuickTile).setOnClickListener {
            promptAddQuickTile()
        }

        findViewById<Button>(R.id.btnPickRingtone).setOnClickListener {
            openStandardRingtonePicker()
        }

        findViewById<Button>(R.id.btnPickSound).setOnClickListener {
            pickAudioLauncher.launch(arrayOf("audio/*"))
        }

        findViewById<Button>(R.id.btnResetSound).setOnClickListener {
            prefs.edit()
                .remove(AppPrefs.KEY_SOUND_URI)
                .remove(AppPrefs.KEY_SOUND_NAME)
                .apply()
            Toast.makeText(this, tr("صدای پیش‌فرض بازیابی شد", "Default alarm restored"), Toast.LENGTH_SHORT).show()
            updateStatusUi()
        }

        findViewById<Button>(R.id.btnTestAlert).setOnClickListener {
            CallAlertService.triggerAlert(this, tr("تست آلارم DND Plus", "DND Plus Alarm Test"))
        }

        findViewById<Button>(R.id.btnStopAlert).setOnClickListener {
            CallAlertService.stopAlert(this)
        }

        findViewById<LinearLayout>(R.id.rowRuntimePerms).setOnClickListener {
            requestRequiredPermissions(showAlreadyGrantedToast = true)
        }

        findViewById<LinearLayout>(R.id.rowDndPolicyPerm).setOnClickListener {
            startActivity(Intent(Settings.ACTION_NOTIFICATION_POLICY_ACCESS_SETTINGS))
        }

        findViewById<LinearLayout>(R.id.rowOverlayPerm).setOnClickListener {
            val intent = Intent(
                Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
                Uri.parse("package:$packageName")
            )
            startActivity(intent)
        }

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
            dividerFullScreenPerm.visibility = View.VISIBLE
            rowFullScreenPerm.visibility = View.VISIBLE
            rowFullScreenPerm.setOnClickListener {
                val intent = Intent(
                    Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT,
                    Uri.parse("package:$packageName")
                )
                startActivity(intent)
            }
        }

        findViewById<LinearLayout>(R.id.rowDeviceSettings).setOnClickListener {
            openDeviceOrAppDetails()
        }

        findViewById<TextView>(R.id.btnClearLog).setOnClickListener {
            CallLogStore.clear(this)
            updateStatusUi()
        }
    }

    private fun markProfileCustom() {
        AppPrefs.setProfileCustom(this)
        suppressControlSync = true
        toggleProfile.clearChecked()
        suppressControlSync = false
        updateProfileDesc()
    }

    private fun updateProfileDesc() {
        val res = when (AppPrefs.getActiveProfile(this)) {
            AppPrefs.PROFILE_NIGHT -> R.string.profile_desc_night
            AppPrefs.PROFILE_NAP -> R.string.profile_desc_nap
            AppPrefs.PROFILE_MEETING -> R.string.profile_desc_meeting
            else -> R.string.profile_desc_custom
        }
        tvProfileDesc.setText(res)
    }

    private fun bindPrefSwitch(
        switchView: SwitchMaterial,
        prefKey: String,
        checkContacts: Boolean
    ) {
        switchView.setOnCheckedChangeListener { _, isChecked ->
            if (suppressControlSync) return@setOnCheckedChangeListener
            markProfileCustom()
            AppPrefs.prefs(this).edit().putBoolean(prefKey, isChecked).apply()
            if (checkContacts) {
                requestMissingPermissionsIfNeeded()
            }
            updateStatusUi()
        }
    }

    private fun updateDndScopeDescription(scope: String) {
        tvDndScopeDesc.text = when (scope) {
            AppPrefs.DND_SCOPE_PRIORITY_ALARMS -> getString(R.string.dnd_desc_priority)
            AppPrefs.DND_SCOPE_ALWAYS -> getString(R.string.dnd_desc_always)
            else -> getString(R.string.dnd_desc_any)
        }
    }

    private fun updateScheduleButtonsText() {
        val start = AppPrefs.getScheduleStartMin(this)
        val end = AppPrefs.getScheduleEndMin(this)
        val startStr = String.format(Locale.US, "%02d:%02d", start / 60, start % 60)
        val endStr = String.format(Locale.US, "%02d:%02d", end / 60, end % 60)
        btnScheduleStart.text = getString(R.string.schedule_start_label, startStr)
        btnScheduleEnd.text = getString(R.string.schedule_end_label, endStr)
    }

    private fun showExceptionsChoiceDialog() {
        val options = arrayOf(
            tr("لیست VIP (همیشه آلارم و روشن شدن صفحه)", "VIP Whitelist (Always alarm & wake)"),
            tr("لیست مسدود (همیشه بی‌صدا و نادیده گرفتن)", "Muted Blocklist (Always silent)")
        )
        AlertDialog.Builder(this)
            .setTitle(getString(R.string.exceptions_btn))
            .setItems(options) { _, which ->
                showNumberListEditorDialog(isVip = (which == 0))
            }
            .show()
    }

    private fun showNumberListEditorDialog(isVip: Boolean) {
        val current = if (isVip) AppPrefs.getVipNumbers(this) else AppPrefs.getMutedNumbers(this)
        val title = if (isVip) {
            tr("شماره‌های VIP (همیشه آلارم)", "VIP Numbers (Always Alarm)")
        } else {
            tr("شماره‌های مسدود (همیشه بی‌صدا)", "Muted Numbers (Always Silent)")
        }

        if (current.isEmpty()) {
            showAddNumberDialog(isVip)
            return
        }

        val displayItems = current.map { "✕  $it" }.toTypedArray()
        AlertDialog.Builder(this)
            .setTitle(title)
            .setItems(displayItems) { _, idx ->
                val updated = current.toMutableList().apply { removeAt(idx) }
                if (isVip) AppPrefs.setVipNumbers(this, updated) else AppPrefs.setMutedNumbers(this, updated)
                updateStatusUi()
                showNumberListEditorDialog(isVip)
            }
            .setPositiveButton(tr("افزودن شماره", "Add Number")) { _, _ ->
                showAddNumberDialog(isVip)
            }
            .setNegativeButton(tr("بستن", "Close"), null)
            .show()
    }

    private fun showAddNumberDialog(isVip: Boolean) {
        val input = EditText(this).apply {
            inputType = InputType.TYPE_CLASS_PHONE
            hint = tr("مثلاً 09123456789 یا پیش‌شماره 02188", "e.g. +98912... or prefix 02188")
        }
        val title = if (isVip) {
            tr("افزودن شماره VIP", "Add VIP Number / Prefix")
        } else {
            tr("افزودن شماره مسدود", "Add Muted Number / Prefix")
        }

        AlertDialog.Builder(this)
            .setTitle(title)
            .setMessage(
                tr(
                    "می‌توانید شماره کامل یا ابتدای پیش‌شماره را وارد کنید.",
                    "Enter a full phone number or starting prefix."
                )
            )
            .setView(input)
            .setPositiveButton(tr("ذخیره", "Save")) { _, _ ->
                val raw = input.text.toString().trim()
                val normalized = ContactUtils.normalizePhoneForMatch(raw)
                if (normalized.length < 3) {
                    Toast.makeText(
                        this,
                        tr("حداقل ۳ رقم وارد کنید", "Enter at least 3 digits"),
                        Toast.LENGTH_SHORT
                    ).show()
                } else {
                    val list = (if (isVip) AppPrefs.getVipNumbers(this) else AppPrefs.getMutedNumbers(this))
                        .toMutableList()
                    list.add(raw)
                    if (isVip) AppPrefs.setVipNumbers(this, list) else AppPrefs.setMutedNumbers(this, list)
                    updateStatusUi()
                }
            }
            .setNegativeButton(tr("لغو", "Cancel"), null)
            .show()
    }

    private fun showPrefixListEditorDialog(isAllowed: Boolean) {
        val current = if (isAllowed) AppPrefs.getAllowedPrefixes(this) else AppPrefs.getBlockedPrefixes(this)
        val title = if (isAllowed) {
            tr("پیش‌شماره‌های مجاز (همیشه آلارم)", "Allowed Prefixes (Always Alarm)")
        } else {
            tr("پیش‌شماره‌های غیرمجاز (همیشه بی‌صدا)", "Blocked Prefixes (Always Silent)")
        }

        if (current.isEmpty()) {
            showAddPrefixDialog(isAllowed)
            return
        }

        val displayItems = current.map { "✕  $it" }.toTypedArray()
        val builder = AlertDialog.Builder(this)
            .setTitle(title)
            .setItems(displayItems) { _, idx ->
                val updated = current.toMutableList().apply { removeAt(idx) }
                if (isAllowed) AppPrefs.setAllowedPrefixes(this, updated) else AppPrefs.setBlockedPrefixes(this, updated)
                updateStatusUi()
                showPrefixListEditorDialog(isAllowed)
            }
            .setPositiveButton(tr("افزودن پیش‌شماره", "Add Prefix")) { _, _ ->
                showAddPrefixDialog(isAllowed)
            }
            .setNegativeButton(tr("بستن", "Close"), null)

        val has0942 = current.any { ContactUtils.normalizePrefixForMatch(it) == "0942" }
        if (!isAllowed && !has0942) {
            builder.setNeutralButton(tr("افزودن ۰۹۴۲", "Add 0942")) { _, _ ->
                val updated = current.toMutableList().apply { add("0942") }
                AppPrefs.setBlockedPrefixes(this, updated)
                updateStatusUi()
                showPrefixListEditorDialog(isAllowed = false)
            }
        }
        builder.show()
    }

    private fun showAddPrefixDialog(isAllowed: Boolean) {
        val input = EditText(this).apply {
            inputType = InputType.TYPE_CLASS_PHONE
            hint = tr("مثلاً 0942 یا 02188 یا +44 یا 9000", "e.g. 0942, 02188, +44, or 9000")
        }
        val title = if (isAllowed) {
            tr("افزودن پیش‌شماره مجاز", "Add Allowed Prefix")
        } else {
            tr("افزودن پیش‌شماره غیرمجاز", "Add Blocked Prefix")
        }
        val msg = if (isAllowed) {
            tr(
                "تماس‌هایی که با این پیش‌شماره شروع می‌شوند همیشه آلارم می‌زنند (حتی اگر دسته تماس خاموش باشد).",
                "Calls starting with this prefix will always alert (unless blocked by a more specific rule)."
            )
        } else {
            tr(
                "تماس‌هایی که با این پیش‌شماره شروع می‌شوند (مثل تبلیغاتی 0942) همیشه بی‌صدا می‌مانند و تماس تکراری هم آلارم نمی‌زند.",
                "Calls starting with this prefix (e.g. ad prefix 0942) stay silent and bypass repeat caller alerts."
            )
        }

        val builder = AlertDialog.Builder(this)
            .setTitle(title)
            .setMessage(msg)
            .setView(input)
            .setPositiveButton(tr("ذخیره", "Save")) { _, _ ->
                val raw = input.text.toString().trim()
                val normalized = ContactUtils.normalizePrefixForMatch(raw)
                if (normalized.length < 2) {
                    Toast.makeText(
                        this,
                        tr("حداقل ۲ رقم وارد کنید", "Enter at least 2 digits"),
                        Toast.LENGTH_SHORT
                    ).show()
                } else {
                    val existing = if (isAllowed) AppPrefs.getAllowedPrefixes(this) else AppPrefs.getBlockedPrefixes(this)
                    val alreadyExists = existing.any { ContactUtils.normalizePrefixForMatch(it) == normalized }
                    if (!alreadyExists) {
                        val updated = existing.toMutableList().apply { add(normalized) }
                        if (isAllowed) AppPrefs.setAllowedPrefixes(this, updated) else AppPrefs.setBlockedPrefixes(this, updated)
                    }
                    updateStatusUi()
                }
            }
            .setNegativeButton(tr("لغو", "Cancel"), null)

        val currentBlocked = AppPrefs.getBlockedPrefixes(this)
        if (!isAllowed && currentBlocked.none { ContactUtils.normalizePrefixForMatch(it) == "0942" }) {
            builder.setNeutralButton(tr("افزودن ۰۹۴۲", "Add 0942")) { _, _ ->
                val updated = currentBlocked.toMutableList().apply { add("0942") }
                AppPrefs.setBlockedPrefixes(this, updated)
                updateStatusUi()
            }
        }
        builder.show()
    }

    override fun onResume() {
        super.onResume()
        val enabled = AppPrefs.isEnabled(this)
        if (switchEnable.isChecked != enabled) {
            suppressMasterSwitchListener = true
            switchEnable.isChecked = enabled
            suppressMasterSwitchListener = false
        }
        updateStatusUi()
    }

    private fun openStandardRingtonePicker() {
        val existingUriStr = AppPrefs.prefs(this).getString(AppPrefs.KEY_SOUND_URI, null)
        val existingUri = existingUriStr?.let { Uri.parse(it) }
            ?: RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM)

        val intent = Intent(RingtoneManager.ACTION_RINGTONE_PICKER).apply {
            putExtra(RingtoneManager.EXTRA_RINGTONE_TYPE, RingtoneManager.TYPE_ALL)
            putExtra(RingtoneManager.EXTRA_RINGTONE_TITLE, tr("انتخاب زنگ هشدار", "Choose Alarm Sound"))
            putExtra(RingtoneManager.EXTRA_RINGTONE_SHOW_DEFAULT, true)
            putExtra(RingtoneManager.EXTRA_RINGTONE_SHOW_SILENT, false)
            putExtra(RingtoneManager.EXTRA_RINGTONE_EXISTING_URI, existingUri)
        }
        try {
            ringtonePickerLauncher.launch(intent)
        } catch (_: Exception) {
            pickAudioLauncher.launch(arrayOf("audio/*"))
        }
    }

    private fun openDeviceOrAppDetails() {
        val miuiIntent = Intent("miui.intent.action.APP_PERM_EDITOR").apply {
            setClassName(
                "com.miui.securitycenter",
                "com.miui.permcenter.permissions.PermissionsEditorActivity"
            )
            putExtra("extra_pkgname", packageName)
        }
        try {
            startActivity(miuiIntent)
            return
        } catch (_: Exception) {
        }

        val fallback = Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS).apply {
            data = Uri.fromParts("package", packageName, null)
        }
        startActivity(fallback)
    }

    private fun promptAddQuickTile() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            val statusBarManager = getSystemService(StatusBarManager::class.java)
            if (statusBarManager != null) {
                statusBarManager.requestAddTileService(
                    ComponentName(this, DndPlusTileService::class.java),
                    "DND Plus",
                    Icon.createWithResource(this, android.R.drawable.sym_call_incoming),
                    mainExecutor
                ) { resultCode ->
                    val msg = when (resultCode) {
                        StatusBarManager.TILE_ADD_REQUEST_RESULT_TILE_ADDED ->
                            tr("دکمه DND Plus به نوار بالا اضافه شد", "DND Plus tile added to Quick Settings")
                        StatusBarManager.TILE_ADD_REQUEST_RESULT_TILE_ALREADY_ADDED ->
                            tr("این دکمه از قبل در نوار بالا وجود دارد", "Tile is already in Quick Settings")
                        else ->
                            tr(
                                "می‌توانید از دکمه Edit در نوار بالای گوشی آن را اضافه کنید",
                                "Tap Edit in Quick Settings to drag the DND Plus tile up"
                            )
                    }
                    Toast.makeText(this, msg, Toast.LENGTH_SHORT).show()
                }
                return
            }
        }
        showManualTileDialog()
    }

    private fun showManualTileDialog() {
        AlertDialog.Builder(this)
            .setTitle(tr("افزودن دکمه به نوار بالای گوشی", "Add Quick Settings Tile"))
            .setMessage(
                tr(
                    "۱. منوی بالای گوشی (کنار Wi-Fi و DND) را پایین بکشید.\n" +
                        "۲. آیکون ویرایش (مداد / Edit) را بزنید.\n" +
                        "۳. آیکون «DND Plus» را از پایین به بالا بکشید.",
                    "1. Swipe down Quick Settings (near Wi-Fi and DND).\n" +
                        "2. Tap the Edit (pencil) icon.\n" +
                        "3. Drag \"DND Plus\" into active tiles."
                )
            )
            .setPositiveButton(tr("متوجه شدم", "Got it"), null)
            .show()
    }

    private fun resolveFileName(uri: Uri): String? {
        return try {
            contentResolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)
                ?.use { cursor ->
                    if (cursor.moveToFirst()) {
                        val idx = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME)
                        if (idx >= 0) cursor.getString(idx) else null
                    } else null
                }
        } catch (_: Exception) {
            null
        }
    }

    private fun permissionDisplayName(permission: String): String {
        return when (permission) {
            Manifest.permission.READ_PHONE_STATE -> tr("وضعیت تماس", "Phone State")
            Manifest.permission.READ_CALL_LOG -> tr("گزارش تماس", "Call Log")
            Manifest.permission.READ_CONTACTS -> tr("مخاطبین", "Contacts")
            Manifest.permission.POST_NOTIFICATIONS -> tr("نمایش اعلان", "Notifications")
            else -> permission.substringAfterLast('.')
        }
    }

    private fun requestMissingPermissionsIfNeeded() {
        requestRequiredPermissions(showAlreadyGrantedToast = false)
    }

    private fun requestRequiredPermissions(showAlreadyGrantedToast: Boolean) {
        val required = AppPrefs.getRequiredRuntimePermissions(this)
        val missing = required.filter {
            ContextCompat.checkSelfPermission(this, it) != PackageManager.PERMISSION_GRANTED
        }
        if (missing.isEmpty()) {
            if (showAlreadyGrantedToast) {
                Toast.makeText(
                    this,
                    tr("همه دسترسی‌های مورد نیاز فعال هستند", "All required permissions are granted"),
                    Toast.LENGTH_SHORT
                ).show()
            }
        } else {
            permissionLauncher.launch(missing.toTypedArray())
        }
    }

    private fun updateThemeButtonLabel() {
        val res = when (AppPrefs.getThemeMode(this)) {
            AppPrefs.THEME_DARK -> R.string.theme_dark
            AppPrefs.THEME_LIGHT -> R.string.theme_light
            else -> R.string.theme_system
        }
        btnThemeToggle.setText(res)
    }

    private fun updateStatusUi() {
        updateThemeButtonLabel()
        btnLangToggle.text = getString(R.string.lang_label)

        val prefs = AppPrefs.prefs(this)
        val enabled = AppPrefs.isEnabled(this)
        val isDnd = DndUtils.isDndEnabled(this)

        tvDndBadge.text = if (isDnd) getString(R.string.dnd_active_badge) else getString(R.string.dnd_normal_badge)
        tvDndBadge.setBackgroundColor(
            ContextCompat.getColor(this, if (isDnd) R.color.accent_teal_bg else R.color.badge_neutral_bg)
        )
        tvDndBadge.setTextColor(
            ContextCompat.getColor(this, if (isDnd) R.color.accent_teal else R.color.badge_neutral_text)
        )

        if (enabled) {
            tvServiceTitle.text = getString(R.string.service_active_title)
            tvServiceSub.text = buildActiveSummary()
        } else {
            tvServiceTitle.text = getString(R.string.service_inactive_title)
            tvServiceSub.text = getString(R.string.service_inactive_sub)
        }

        // Sleep timer UI
        val timerEnd = AppPrefs.getSleepTimerEndMs(this)
        val remainingMs = timerEnd - System.currentTimeMillis()
        if (remainingMs > 0L) {
            val mins = ceil(remainingMs / 60_000.0).toInt().coerceAtLeast(1)
            tvTimerStatus.visibility = View.VISIBLE
            tvTimerStatus.text = getString(R.string.timer_remaining, mins)
        } else {
            if (timerEnd > 0L) AppPrefs.setSleepTimerEndMs(this, 0L)
            tvTimerStatus.visibility = View.GONE
            suppressControlSync = true
            toggleSleepTimer.check(R.id.btnTimerOff)
            suppressControlSync = false
        }

        // VIP / Muted counts
        val vipCount = AppPrefs.getVipNumbers(this).size
        val mutedCount = AppPrefs.getMutedNumbers(this).size
        tvExceptionsSummary.text = getString(R.string.exceptions_summary, vipCount, mutedCount)

        // Allowed / Blocked prefix counts
        val allowedPrefixes = AppPrefs.getAllowedPrefixes(this)
        val blockedPrefixes = AppPrefs.getBlockedPrefixes(this)
        tvPrefixSummary.text = if (blockedPrefixes.isNotEmpty()) {
            val preview = blockedPrefixes.take(3).joinToString("، ")
            val suffix = if (blockedPrefixes.size > 3) "…" else ""
            getString(
                R.string.prefix_summary_with_preview,
                allowedPrefixes.size,
                blockedPrefixes.size,
                preview + suffix
            )
        } else {
            getString(R.string.prefix_summary, allowedPrefixes.size, blockedPrefixes.size)
        }

        // Permissions
        val required = AppPrefs.getRequiredRuntimePermissions(this)
        val missing = required.filter {
            ContextCompat.checkSelfPermission(this, it) != PackageManager.PERMISSION_GRANTED
        }
        val colorOk = ContextCompat.getColor(this, R.color.status_ok)
        val colorWarn = ContextCompat.getColor(this, R.color.status_warn)
        val colorErr = ContextCompat.getColor(this, R.color.status_err)
        val colorNeutral = ContextCompat.getColor(this, R.color.text_secondary)

        when {
            required.isEmpty() -> {
                tvPermRuntimeStatus.text = tr("با تنظیمات فعلی هیچ دسترسی فعالی نیاز نیست", "No runtime permissions needed right now")
                badgeRuntimePerms.text = tr("بدون نیاز", "None")
                badgeRuntimePerms.setTextColor(colorNeutral)
            }
            missing.isEmpty() -> {
                val activeList = required.joinToString(tr("، ", ", ")) { permissionDisplayName(it) }
                tvPermRuntimeStatus.text = tr("تایید شده: $activeList", "Granted: $activeList")
                badgeRuntimePerms.text = tr("فعال", "Active")
                badgeRuntimePerms.setTextColor(colorOk)
            }
            else -> {
                val missingList = missing.joinToString(tr("، ", ", ")) { permissionDisplayName(it) }
                tvPermRuntimeStatus.text = tr("نیاز به تایید: $missingList", "Required: $missingList")
                badgeRuntimePerms.text = tr("درخواست مجوز", "Grant")
                badgeRuntimePerms.setTextColor(colorErr)
            }
        }

        if (DndUtils.hasDndPolicyAccess(this)) {
            tvPermDndPolicyStatus.text = tr("تغییر خودکار DND و صدای زنگ فعال است", "Automatic DND & volume control enabled")
            badgeDndPolicyPerm.text = tr("فعال", "Active")
            badgeDndPolicyPerm.setTextColor(colorOk)
        } else {
            tvPermDndPolicyStatus.text = getString(R.string.dnd_policy_sub)
            badgeDndPolicyPerm.text = tr("نیاز به تایید", "Grant")
            badgeDndPolicyPerm.setTextColor(colorWarn)
        }

        if (Settings.canDrawOverlays(this)) {
            tvPermOverlayStatus.text = tr("مجوز نمایش روی صفحه قفل فعال است", "Overlay above lockscreen is active")
            badgeOverlayPerm.text = tr("فعال", "Active")
            badgeOverlayPerm.setTextColor(colorOk)
        } else {
            tvPermOverlayStatus.text = getString(R.string.overlay_sub)
            badgeOverlayPerm.text = tr("غیرفعال", "Off")
            badgeOverlayPerm.setTextColor(colorWarn)
        }

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
            val nm = getSystemService(NotificationManager::class.java)
            if (nm.canUseFullScreenIntent()) {
                tvPermFullScreenStatus.text = tr("نمایش تمام‌صفحه روی صفحه قفل فعال است", "Full-screen lockscreen alert is active")
                badgeFullScreenPerm.text = tr("فعال", "Active")
                badgeFullScreenPerm.setTextColor(colorOk)
            } else {
                tvPermFullScreenStatus.text = getString(R.string.fullscreen_sub)
                badgeFullScreenPerm.text = tr("غیرفعال", "Off")
                badgeFullScreenPerm.setTextColor(colorWarn)
            }
        }

        val soundName = prefs.getString(AppPrefs.KEY_SOUND_NAME, null)
        val soundUri = prefs.getString(AppPrefs.KEY_SOUND_URI, null)
        tvSoundPath.text = when {
            !soundName.isNullOrBlank() -> getString(R.string.sound_selected, soundName)
            !soundUri.isNullOrBlank() -> getString(R.string.sound_custom_unnamed)
            else -> getString(R.string.sound_default)
        }

        val logText = CallLogStore.readAll(this)
        tvEventLog.text = if (logText == "هنوز تماسی ثبت نشده است.") {
            getString(R.string.no_events_yet)
        } else {
            logText
        }
    }

    private fun buildActiveSummary(): String {
        val simText = when (AppPrefs.getSimFilter(this)) {
            AppPrefs.SIM_1_ONLY -> getString(R.string.sim_short_1)
            AppPrefs.SIM_2_ONLY -> getString(R.string.sim_short_2)
            else -> getString(R.string.sim_short_all)
        }
        return if (AppPrefs.isCallEnabled(this)) {
            getString(R.string.service_active_calls_on, simText)
        } else {
            getString(R.string.service_active_calls_off, simText)
        }
    }
}
