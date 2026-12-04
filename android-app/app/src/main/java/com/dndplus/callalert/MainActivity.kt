package com.dndplus.callalert

import android.Manifest
import android.app.Activity
import android.app.NotificationManager
import android.app.StatusBarManager
import android.content.ComponentName
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Color
import android.graphics.drawable.Icon
import android.media.RingtoneManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.OpenableColumns
import android.provider.Settings
import android.view.View
import android.widget.Button
import android.widget.LinearLayout
import android.widget.SeekBar
import android.widget.TextView
import android.widget.Toast
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AlertDialog
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import androidx.core.content.IntentCompat
import com.google.android.material.button.MaterialButtonToggleGroup
import com.google.android.material.switchmaterial.SwitchMaterial

class MainActivity : AppCompatActivity() {

    private lateinit var tvDndBadge: TextView
    private lateinit var tvServiceTitle: TextView
    private lateinit var tvServiceSub: TextView
    private lateinit var switchEnable: SwitchMaterial
    private lateinit var switchSyncDnd: SwitchMaterial
    private lateinit var toggleSimFilter: MaterialButtonToggleGroup
    private lateinit var toggleDndScope: MaterialButtonToggleGroup
    private lateinit var tvDndScopeDesc: TextView

    // Call filters
    private lateinit var switchCallEnabled: SwitchMaterial
    private lateinit var layoutCallOptions: LinearLayout
    private lateinit var switchCallPrivate: SwitchMaterial
    private lateinit var switchCallUnknownMobile: SwitchMaterial
    private lateinit var switchCallUnknownLandline: SwitchMaterial
    private lateinit var switchCallUnknownService: SwitchMaterial
    private lateinit var switchCallStarred: SwitchMaterial
    private lateinit var switchCallSaved: SwitchMaterial

    // SMS filters
    private lateinit var switchSmsEnabled: SwitchMaterial
    private lateinit var layoutSmsOptions: LinearLayout
    private lateinit var toggleSmsMode: MaterialButtonToggleGroup
    private lateinit var switchSmsStarred: SwitchMaterial
    private lateinit var switchSmsSaved: SwitchMaterial
    private lateinit var switchSmsUnknownMobile: SwitchMaterial
    private lateinit var switchSmsUnknownLandline: SwitchMaterial
    private lateinit var switchSmsUnknownService: SwitchMaterial

    // Audio & Behavior
    private lateinit var tvSoundPath: TextView
    private lateinit var switchAutoVolume: SwitchMaterial
    private lateinit var layoutVolumeSliders: LinearLayout
    private lateinit var tvSleepVolumeValue: TextView
    private lateinit var seekSleepVolume: SeekBar
    private lateinit var tvAwakeVolumeValue: TextView
    private lateinit var seekAwakeVolume: SeekBar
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
            } ?: resolveFileName(pickedUri) ?: "زنگ انتخاب‌شده"

            prefs.edit()
                .putString(AppPrefs.KEY_SOUND_URI, pickedUri.toString())
                .putString(AppPrefs.KEY_SOUND_NAME, title)
                .apply()
            Toast.makeText(this, "صدای آلارم ذخیره شد: $title", Toast.LENGTH_SHORT).show()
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
            val displayName = resolveFileName(uri) ?: "فایل صوتی انتخاب‌شده"
            AppPrefs.prefs(this)
                .edit()
                .putString(AppPrefs.KEY_SOUND_URI, uri.toString())
                .putString(AppPrefs.KEY_SOUND_NAME, displayName)
                .apply()
            Toast.makeText(this, "فایل صوتی ذخیره شد", Toast.LENGTH_SHORT).show()
            updateStatusUi()
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main)

        bindViews()
        loadInitialState()
        bindListeners()
        updateStatusUi()
    }

    private fun bindViews() {
        tvDndBadge = findViewById(R.id.tvDndBadge)
        tvServiceTitle = findViewById(R.id.tvServiceTitle)
        tvServiceSub = findViewById(R.id.tvServiceSub)
        switchEnable = findViewById(R.id.switchEnable)
        switchSyncDnd = findViewById(R.id.switchSyncDnd)
        toggleSimFilter = findViewById(R.id.toggleSimFilter)
        toggleDndScope = findViewById(R.id.toggleDndScope)
        tvDndScopeDesc = findViewById(R.id.tvDndScopeDesc)

        switchCallEnabled = findViewById(R.id.switchCallEnabled)
        layoutCallOptions = findViewById(R.id.layoutCallOptions)
        switchCallPrivate = findViewById(R.id.switchCallPrivate)
        switchCallUnknownMobile = findViewById(R.id.switchCallUnknownMobile)
        switchCallUnknownLandline = findViewById(R.id.switchCallUnknownLandline)
        switchCallUnknownService = findViewById(R.id.switchCallUnknownService)
        switchCallStarred = findViewById(R.id.switchCallStarred)
        switchCallSaved = findViewById(R.id.switchCallSaved)

        switchSmsEnabled = findViewById(R.id.switchSmsEnabled)
        layoutSmsOptions = findViewById(R.id.layoutSmsOptions)
        toggleSmsMode = findViewById(R.id.toggleSmsMode)
        switchSmsStarred = findViewById(R.id.switchSmsStarred)
        switchSmsSaved = findViewById(R.id.switchSmsSaved)
        switchSmsUnknownMobile = findViewById(R.id.switchSmsUnknownMobile)
        switchSmsUnknownLandline = findViewById(R.id.switchSmsUnknownLandline)
        switchSmsUnknownService = findViewById(R.id.switchSmsUnknownService)

        tvSoundPath = findViewById(R.id.tvSoundPath)
        switchAutoVolume = findViewById(R.id.switchAutoVolume)
        layoutVolumeSliders = findViewById(R.id.layoutVolumeSliders)
        tvSleepVolumeValue = findViewById(R.id.tvSleepVolumeValue)
        seekSleepVolume = findViewById(R.id.seekSleepVolume)
        tvAwakeVolumeValue = findViewById(R.id.tvAwakeVolumeValue)
        seekAwakeVolume = findViewById(R.id.seekAwakeVolume)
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

    private fun loadInitialState() {
        val prefs = AppPrefs.prefs(this)
        val isEnabled = AppPrefs.isEnabled(this)

        switchEnable.isChecked = isEnabled
        switchSyncDnd.isChecked = AppPrefs.isSyncSystemDnd(this)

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

        val callEnabled = AppPrefs.isCallEnabled(this)
        switchCallEnabled.isChecked = callEnabled
        layoutCallOptions.visibility = if (callEnabled) View.VISIBLE else View.GONE
        switchCallPrivate.isChecked = prefs.getBoolean(AppPrefs.KEY_CALL_PRIVATE, true)
        switchCallUnknownMobile.isChecked = prefs.getBoolean(AppPrefs.KEY_CALL_UNKNOWN_MOBILE, true)
        switchCallUnknownLandline.isChecked = prefs.getBoolean(AppPrefs.KEY_CALL_UNKNOWN_LANDLINE, true)
        switchCallUnknownService.isChecked = prefs.getBoolean(AppPrefs.KEY_CALL_UNKNOWN_SERVICE, true)
        switchCallStarred.isChecked = prefs.getBoolean(AppPrefs.KEY_CALL_STARRED_CONTACTS, false)
        switchCallSaved.isChecked = prefs.getBoolean(AppPrefs.KEY_CALL_SAVED_CONTACTS, false)

        val smsEnabled = AppPrefs.isSmsEnabled(this)
        switchSmsEnabled.isChecked = smsEnabled
        layoutSmsOptions.visibility = if (smsEnabled) View.VISIBLE else View.GONE
        toggleSmsMode.check(
            if (AppPrefs.getSmsAlertMode(this) == AppPrefs.SMS_MODE_ALARM) R.id.btnSmsAlarm else R.id.btnSmsChime
        )
        switchSmsStarred.isChecked = prefs.getBoolean(AppPrefs.KEY_SMS_STARRED_CONTACTS, true)
        switchSmsSaved.isChecked = prefs.getBoolean(AppPrefs.KEY_SMS_SAVED_CONTACTS, true)
        switchSmsUnknownMobile.isChecked = prefs.getBoolean(AppPrefs.KEY_SMS_UNKNOWN_MOBILE, true)
        switchSmsUnknownLandline.isChecked = prefs.getBoolean(AppPrefs.KEY_SMS_UNKNOWN_LANDLINE, false)
        switchSmsUnknownService.isChecked = prefs.getBoolean(AppPrefs.KEY_SMS_UNKNOWN_SERVICE, false)

        val autoVol = AppPrefs.isAutoRingVolume(this)
        val sleepVol = AppPrefs.getSleepVolumePercent(this)
        val awakeVol = AppPrefs.getAwakeVolumePercent(this)
        switchAutoVolume.isChecked = autoVol
        seekSleepVolume.progress = sleepVol - 10
        seekAwakeVolume.progress = awakeVol - 10
        tvSleepVolumeValue.text = "${sleepVol}%"
        tvAwakeVolumeValue.text = "${awakeVol}%"
        layoutVolumeSliders.visibility = if (autoVol) View.VISIBLE else View.GONE

        val durationSec = AppPrefs.getAlarmDurationSec(this)
        seekAlarmDuration.progress = ((durationSec - 10) / 5).coerceIn(0, 22)
        tvAlarmDurationValue.text = "$durationSec ثانیه"

        switchWakeScreen.isChecked = AppPrefs.isWakeScreenEnabled(this)
        switchVibrate.isChecked = AppPrefs.isAlertVibrateEnabled(this)
        switchHardwareDismiss.isChecked = AppPrefs.isHardwareKeyDismissEnabled(this)

        if (isEnabled) {
            CallAlertService.startMonitor(this)
        } else {
            CallAlertService.stopMonitor(this)
        }
    }

    private fun bindListeners() {
        val prefs = AppPrefs.prefs(this)

        switchEnable.setOnCheckedChangeListener { _, isChecked ->
            if (suppressMasterSwitchListener) return@setOnCheckedChangeListener
            if (isChecked) {
                requestMissingPermissionsIfNeeded()
            }
            val ok = DndUtils.applySleepMode(this, enableSleep = isChecked)
            if (!ok && isChecked) {
                Toast.makeText(
                    this,
                    "برای تغییر خودکار DND، مجوز تغییر DND را در پایین صفحه تایید کنید",
                    Toast.LENGTH_LONG
                ).show()
            }
            DndPlusTileService.requestSync(this)
            updateStatusUi()
        }

        switchSyncDnd.setOnCheckedChangeListener { _, isChecked ->
            prefs.edit().putBoolean(AppPrefs.KEY_SYNC_SYSTEM_DND, isChecked).apply()
            if (isChecked && !DndUtils.hasDndPolicyAccess(this)) {
                startActivity(Intent(Settings.ACTION_NOTIFICATION_POLICY_ACCESS_SETTINGS))
            }
        }

        toggleSimFilter.addOnButtonCheckedListener { _, checkedId, isChecked ->
            if (!isChecked) return@addOnButtonCheckedListener
            val value = when (checkedId) {
                R.id.btnSim1 -> AppPrefs.SIM_1_ONLY
                R.id.btnSim2 -> AppPrefs.SIM_2_ONLY
                else -> AppPrefs.SIM_ALL
            }
            prefs.edit().putString(AppPrefs.KEY_SIM_FILTER, value).apply()
        }

        toggleDndScope.addOnButtonCheckedListener { _, checkedId, isChecked ->
            if (!isChecked) return@addOnButtonCheckedListener
            val scope = when (checkedId) {
                R.id.btnDndPriority -> AppPrefs.DND_SCOPE_PRIORITY_ALARMS
                R.id.btnDndAlways -> AppPrefs.DND_SCOPE_ALWAYS
                else -> AppPrefs.DND_SCOPE_NOT_ALLOW_ALL
            }
            prefs.edit().putString(AppPrefs.KEY_DND_SCOPE, scope).apply()
            updateDndScopeDescription(scope)
        }

        // Call switches
        switchCallEnabled.setOnCheckedChangeListener { _, isChecked ->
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
            prefs.edit().putBoolean(AppPrefs.KEY_CALL_SAVED_CONTACTS, isChecked).apply()
            if (isChecked && !switchCallStarred.isChecked) {
                switchCallStarred.isChecked = true
            }
            requestMissingPermissionsIfNeeded()
            updateStatusUi()
        }

        // SMS switches
        switchSmsEnabled.setOnCheckedChangeListener { _, isChecked ->
            prefs.edit().putBoolean(AppPrefs.KEY_SMS_ENABLED, isChecked).apply()
            layoutSmsOptions.visibility = if (isChecked) View.VISIBLE else View.GONE
            if (isChecked) requestMissingPermissionsIfNeeded()
            updateStatusUi()
        }

        toggleSmsMode.addOnButtonCheckedListener { _, checkedId, isChecked ->
            if (!isChecked) return@addOnButtonCheckedListener
            val mode = if (checkedId == R.id.btnSmsAlarm) AppPrefs.SMS_MODE_ALARM else AppPrefs.SMS_MODE_CHIME
            prefs.edit().putString(AppPrefs.KEY_SMS_ALERT_MODE, mode).apply()
        }

        bindPrefSwitch(switchSmsStarred, AppPrefs.KEY_SMS_STARRED_CONTACTS, checkContacts = true)
        switchSmsSaved.setOnCheckedChangeListener { _, isChecked ->
            prefs.edit().putBoolean(AppPrefs.KEY_SMS_SAVED_CONTACTS, isChecked).apply()
            if (isChecked && !switchSmsStarred.isChecked) {
                switchSmsStarred.isChecked = true
            }
            requestMissingPermissionsIfNeeded()
            updateStatusUi()
        }
        bindPrefSwitch(switchSmsUnknownMobile, AppPrefs.KEY_SMS_UNKNOWN_MOBILE, checkContacts = true)
        bindPrefSwitch(switchSmsUnknownLandline, AppPrefs.KEY_SMS_UNKNOWN_LANDLINE, checkContacts = true)
        bindPrefSwitch(switchSmsUnknownService, AppPrefs.KEY_SMS_UNKNOWN_SERVICE, checkContacts = true)

        // Volume & audio behavior
        switchAutoVolume.setOnCheckedChangeListener { _, isChecked ->
            prefs.edit().putBoolean(AppPrefs.KEY_AUTO_RING_VOLUME, isChecked).apply()
            layoutVolumeSliders.visibility = if (isChecked) View.VISIBLE else View.GONE
            if (isChecked && !DndUtils.hasDndPolicyAccess(this)) {
                Toast.makeText(
                    this,
                    "برای تغییر خودکار صدای زنگ گوشی، مجوز تغییر DND لازم است",
                    Toast.LENGTH_LONG
                ).show()
            }
        }

        seekSleepVolume.setOnSeekBarChangeListener(object : SeekBar.OnSeekBarChangeListener {
            override fun onProgressChanged(seekBar: SeekBar?, progress: Int, fromUser: Boolean) {
                val pct = (progress + 10).coerceIn(10, 100)
                tvSleepVolumeValue.text = "${pct}%"
                if (fromUser) {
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
                    prefs.edit().putInt(AppPrefs.KEY_AWAKE_VOLUME_PERCENT, pct).apply()
                }
            }

            override fun onStartTrackingTouch(seekBar: SeekBar?) {}
            override fun onStopTrackingTouch(seekBar: SeekBar?) {}
        })

        seekAlarmDuration.setOnSeekBarChangeListener(object : SeekBar.OnSeekBarChangeListener {
            override fun onProgressChanged(seekBar: SeekBar?, progress: Int, fromUser: Boolean) {
                val sec = (10 + progress * 5).coerceIn(10, 120)
                tvAlarmDurationValue.text = "$sec ثانیه"
                if (fromUser) {
                    prefs.edit().putInt(AppPrefs.KEY_ALARM_DURATION_SEC, sec).apply()
                }
            }

            override fun onStartTrackingTouch(seekBar: SeekBar?) {}
            override fun onStopTrackingTouch(seekBar: SeekBar?) {}
        })

        switchWakeScreen.setOnCheckedChangeListener { _, isChecked ->
            prefs.edit().putBoolean(AppPrefs.KEY_WAKE_SCREEN, isChecked).apply()
        }
        switchVibrate.setOnCheckedChangeListener { _, isChecked ->
            prefs.edit().putBoolean(AppPrefs.KEY_ALERT_VIBRATE, isChecked).apply()
        }
        switchHardwareDismiss.setOnCheckedChangeListener { _, isChecked ->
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
            Toast.makeText(this, "صدای پیش‌فرض بازیابی شد", Toast.LENGTH_SHORT).show()
            updateStatusUi()
        }

        findViewById<Button>(R.id.btnTestAlert).setOnClickListener {
            CallAlertService.triggerAlert(this, "تست آلارم DND Plus")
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

    private fun bindPrefSwitch(
        switchView: SwitchMaterial,
        prefKey: String,
        checkContacts: Boolean
    ) {
        switchView.setOnCheckedChangeListener { _, isChecked ->
            AppPrefs.prefs(this).edit().putBoolean(prefKey, isChecked).apply()
            if (checkContacts) {
                requestMissingPermissionsIfNeeded()
            }
            updateStatusUi()
        }
    }

    private fun updateDndScopeDescription(scope: String) {
        tvDndScopeDesc.text = when (scope) {
            AppPrefs.DND_SCOPE_PRIORITY_ALARMS ->
                "فقط در حالت Priority یا Alarms (در سکوت کامل Total Silence زنگ نزند)"
            AppPrefs.DND_SCOPE_ALWAYS ->
                "تا زمانی که DND Plus روشن است اجرا می‌شود، حتی اگر DND گوشی خاموش باشد"
            else ->
                "هر زمان DND گوشی روشن باشد (غیر از حالت عادی Allow All)"
        }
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
            putExtra(RingtoneManager.EXTRA_RINGTONE_TITLE, "انتخاب زنگ هشدار")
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
                            "دکمه DND Plus به نوار بالا اضافه شد"
                        StatusBarManager.TILE_ADD_REQUEST_RESULT_TILE_ALREADY_ADDED ->
                            "این دکمه از قبل در نوار بالا وجود دارد"
                        else ->
                            "می‌توانید از دکمه Edit در نوار بالای گوشی آن را اضافه کنید"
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
            .setTitle("افزودن دکمه به نوار بالای گوشی")
            .setMessage(
                "۱. منوی بالای گوشی (کنار Wi-Fi و DND) را پایین بکشید.\n" +
                    "۲. آیکون ویرایش (مداد / Edit) را بزنید.\n" +
                    "۳. آیکون «DND Plus» را از پایین به بالا بکشید.\n\n" +
                    "از این پس هر وقت خواستید بخوابید، کافیست همین یک دکمه را بزنید تا DND و قوانین شما فعال شود."
            )
            .setPositiveButton("متوجه شدم", null)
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
            Manifest.permission.READ_PHONE_STATE -> "وضعیت تماس"
            Manifest.permission.READ_CALL_LOG -> "گزارش تماس (تشخیص شماره)"
            Manifest.permission.RECEIVE_SMS -> "دریافت پیامک"
            Manifest.permission.READ_CONTACTS -> "مخاطبین"
            Manifest.permission.POST_NOTIFICATIONS -> "نمایش اعلان"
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
                Toast.makeText(this, "همه دسترسی‌های مورد نیاز فعال هستند", Toast.LENGTH_SHORT).show()
            }
        } else {
            permissionLauncher.launch(missing.toTypedArray())
        }
    }

    private fun updateStatusUi() {
        val prefs = AppPrefs.prefs(this)
        val enabled = AppPrefs.isEnabled(this)
        val isDnd = DndUtils.isDndEnabled(this)

        tvDndBadge.text = if (isDnd) "DND فعال" else "حالت عادی"
        tvDndBadge.setBackgroundColor(
            Color.parseColor(if (isDnd) "#CCFBF1" else "#E2E8F0")
        )
        tvDndBadge.setTextColor(
            Color.parseColor(if (isDnd) "#0F766E" else "#334155")
        )

        if (enabled) {
            tvServiceTitle.text = "حالت خواب فعال است"
            tvServiceSub.text = buildActiveSummary()
        } else {
            tvServiceTitle.text = "سرویس خاموش است"
            tvServiceSub.text = "در طول روز در پس‌زمینه اجرا نمی‌شود"
        }

        val required = AppPrefs.getRequiredRuntimePermissions(this)
        val missing = required.filter {
            ContextCompat.checkSelfPermission(this, it) != PackageManager.PERMISSION_GRANTED
        }
        when {
            required.isEmpty() -> {
                tvPermRuntimeStatus.text = "با تنظیمات فعلی هیچ دسترسی فعالی نیاز نیست"
                badgeRuntimePerms.text = "بدون نیاز"
                badgeRuntimePerms.setTextColor(Color.parseColor("#64748B"))
            }
            missing.isEmpty() -> {
                val activeList = required.joinToString("، ") { permissionDisplayName(it) }
                tvPermRuntimeStatus.text = "تایید شده: $activeList"
                badgeRuntimePerms.text = "فعال"
                badgeRuntimePerms.setTextColor(Color.parseColor("#0F766E"))
            }
            else -> {
                val missingList = missing.joinToString("، ") { permissionDisplayName(it) }
                tvPermRuntimeStatus.text = "نیاز به تایید: $missingList"
                badgeRuntimePerms.text = "درخواست مجوز"
                badgeRuntimePerms.setTextColor(Color.parseColor("#DC2626"))
            }
        }

        val hasDndPolicy = DndUtils.hasDndPolicyAccess(this)
        if (hasDndPolicy) {
            tvPermDndPolicyStatus.text = "تغییر خودکار DND و صدای زنگ فعال است"
            badgeDndPolicyPerm.text = "فعال"
            badgeDndPolicyPerm.setTextColor(Color.parseColor("#0F766E"))
        } else {
            tvPermDndPolicyStatus.text = "برای تغییر خودکار DND و صدای زنگ لمس کنید"
            badgeDndPolicyPerm.text = "نیاز به تایید"
            badgeDndPolicyPerm.setTextColor(Color.parseColor("#D97706"))
        }

        val canOverlay = Settings.canDrawOverlays(this)
        if (canOverlay) {
            tvPermOverlayStatus.text = "مجوز نمایش روی صفحه قفل فعال است"
            badgeOverlayPerm.text = "فعال"
            badgeOverlayPerm.setTextColor(Color.parseColor("#0F766E"))
        } else {
            tvPermOverlayStatus.text = "برای باز شدن فوری پنجره هشدار لمس کنید"
            badgeOverlayPerm.text = "غیرفعال"
            badgeOverlayPerm.setTextColor(Color.parseColor("#D97706"))
        }

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
            val nm = getSystemService(NotificationManager::class.java)
            val canFullScreen = nm.canUseFullScreenIntent()
            if (canFullScreen) {
                tvPermFullScreenStatus.text = "نمایش تمام‌صفحه روی صفحه قفل فعال است"
                badgeFullScreenPerm.text = "فعال"
                badgeFullScreenPerm.setTextColor(Color.parseColor("#0F766E"))
            } else {
                tvPermFullScreenStatus.text = "برای روشن شدن صفحه هنگام قفل لمس کنید"
                badgeFullScreenPerm.text = "غیرفعال"
                badgeFullScreenPerm.setTextColor(Color.parseColor("#D97706"))
            }
        }

        val soundName = prefs.getString(AppPrefs.KEY_SOUND_NAME, null)
        val soundUri = prefs.getString(AppPrefs.KEY_SOUND_URI, null)
        tvSoundPath.text = when {
            !soundName.isNullOrBlank() -> "صدای انتخابی: $soundName"
            !soundUri.isNullOrBlank() -> "فایل صوتی سفارشی انتخاب شده"
            else -> "صدای پیش‌فرض آلارم سیستم"
        }

        tvEventLog.text = CallLogStore.readAll(this)
    }

    private fun buildActiveSummary(): String {
        val parts = mutableListOf<String>()
        if (AppPrefs.isCallEnabled(this)) parts.add("تماس")
        if (AppPrefs.isSmsEnabled(this)) parts.add("پیامک")
        val simText = when (AppPrefs.getSimFilter(this)) {
            AppPrefs.SIM_1_ONLY -> "سیم ۱"
            AppPrefs.SIM_2_ONLY -> "سیم ۲"
            else -> "هر دو سیم"
        }
        return if (parts.isEmpty()) {
            "هیچ فیلتری فعال نیست ($simText)"
        } else {
            "پایش ${parts.joinToString(" و ")} روی $simText"
        }
    }
}
