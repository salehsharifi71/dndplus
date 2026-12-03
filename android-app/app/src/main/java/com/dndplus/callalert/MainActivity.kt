package com.dndplus.callalert

import android.Manifest
import android.app.Activity
import android.app.NotificationManager
import android.app.StatusBarManager
import android.content.ComponentName
import android.content.Context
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
import com.google.android.material.switchmaterial.SwitchMaterial

class MainActivity : AppCompatActivity() {

    companion object {
        const val PREFS_NAME = "dnd_plus_prefs"
        const val KEY_ENABLED = "service_enabled"
        const val KEY_SYNC_SYSTEM_DND = "sync_system_dnd"
        const val KEY_SIM1_ONLY = "sim1_only"
        const val KEY_SOUND_URI = "custom_sound_uri"
        const val KEY_SOUND_NAME = "custom_sound_name"
        const val KEY_AUTO_RING_VOLUME = "auto_ring_volume"
        const val KEY_SLEEP_VOLUME_PERCENT = "sleep_volume_percent"
        const val KEY_AWAKE_VOLUME_PERCENT = "awake_volume_percent"

        const val DEFAULT_SLEEP_VOLUME = 40
        const val DEFAULT_AWAKE_VOLUME = 100
    }

    private lateinit var tvDndBadge: TextView
    private lateinit var tvServiceTitle: TextView
    private lateinit var tvServiceSub: TextView
    private lateinit var tvSoundPath: TextView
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
    private lateinit var switchEnable: SwitchMaterial
    private lateinit var switchSyncDnd: SwitchMaterial
    private lateinit var switchSim1Only: SwitchMaterial
    private lateinit var switchAutoVolume: SwitchMaterial
    private lateinit var layoutVolumeSliders: LinearLayout
    private lateinit var tvSleepVolumeValue: TextView
    private lateinit var seekSleepVolume: SeekBar
    private lateinit var tvAwakeVolumeValue: TextView
    private lateinit var seekAwakeVolume: SeekBar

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
        val prefs = getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        if (pickedUri != null) {
            val title = try {
                RingtoneManager.getRingtone(this, pickedUri)?.getTitle(this)
            } catch (_: Exception) {
                null
            } ?: resolveFileName(pickedUri) ?: "زنگ انتخاب‌شده"

            prefs.edit()
                .putString(KEY_SOUND_URI, pickedUri.toString())
                .putString(KEY_SOUND_NAME, title)
                .apply()
            Toast.makeText(this, "صدای آلارم ذخیره شد: $title", Toast.LENGTH_SHORT).show()
        } else {
            prefs.edit()
                .remove(KEY_SOUND_URI)
                .remove(KEY_SOUND_NAME)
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
            getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
                .edit()
                .putString(KEY_SOUND_URI, uri.toString())
                .putString(KEY_SOUND_NAME, displayName)
                .apply()
            Toast.makeText(this, "فایل صوتی ذخیره شد", Toast.LENGTH_SHORT).show()
            updateStatusUi()
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main)

        tvDndBadge = findViewById(R.id.tvDndBadge)
        tvServiceTitle = findViewById(R.id.tvServiceTitle)
        tvServiceSub = findViewById(R.id.tvServiceSub)
        tvSoundPath = findViewById(R.id.tvSoundPath)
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
        switchEnable = findViewById(R.id.switchEnable)
        switchSyncDnd = findViewById(R.id.switchSyncDnd)
        switchSim1Only = findViewById(R.id.switchSim1Only)
        switchAutoVolume = findViewById(R.id.switchAutoVolume)
        layoutVolumeSliders = findViewById(R.id.layoutVolumeSliders)
        tvSleepVolumeValue = findViewById(R.id.tvSleepVolumeValue)
        seekSleepVolume = findViewById(R.id.seekSleepVolume)
        tvAwakeVolumeValue = findViewById(R.id.tvAwakeVolumeValue)
        seekAwakeVolume = findViewById(R.id.seekAwakeVolume)

        val prefs = getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val isEnabled = prefs.getBoolean(KEY_ENABLED, false)
        switchEnable.isChecked = isEnabled
        switchSyncDnd.isChecked = prefs.getBoolean(KEY_SYNC_SYSTEM_DND, true)
        switchSim1Only.isChecked = prefs.getBoolean(KEY_SIM1_ONLY, false)

        val autoVol = prefs.getBoolean(KEY_AUTO_RING_VOLUME, true)
        val sleepVol = prefs.getInt(KEY_SLEEP_VOLUME_PERCENT, DEFAULT_SLEEP_VOLUME).coerceIn(10, 100)
        val awakeVol = prefs.getInt(KEY_AWAKE_VOLUME_PERCENT, DEFAULT_AWAKE_VOLUME).coerceIn(10, 100)
        switchAutoVolume.isChecked = autoVol
        seekSleepVolume.progress = sleepVol - 10
        seekAwakeVolume.progress = awakeVol - 10
        tvSleepVolumeValue.text = "${sleepVol}%"
        tvAwakeVolumeValue.text = "${awakeVol}%"
        layoutVolumeSliders.visibility = if (autoVol) View.VISIBLE else View.GONE

        if (isEnabled) {
            CallAlertService.startMonitor(this)
        } else {
            CallAlertService.stopMonitor(this)
        }

        switchEnable.setOnCheckedChangeListener { _, isChecked ->
            if (suppressMasterSwitchListener) return@setOnCheckedChangeListener
            val ok = DndUtils.applySleepMode(this, enableSleep = isChecked)
            if (!ok && isChecked) {
                Toast.makeText(
                    this,
                    "برای تغییر خودکار DND، مجوز تغییر DND را از پایین صفحه تایید کنید",
                    Toast.LENGTH_LONG
                ).show()
            }
            DndPlusTileService.requestSync(this)
            updateStatusUi()
        }

        switchSyncDnd.setOnCheckedChangeListener { _, isChecked ->
            prefs.edit().putBoolean(KEY_SYNC_SYSTEM_DND, isChecked).apply()
            if (isChecked && !DndUtils.hasDndPolicyAccess(this)) {
                startActivity(Intent(Settings.ACTION_NOTIFICATION_POLICY_ACCESS_SETTINGS))
            }
        }

        switchSim1Only.setOnCheckedChangeListener { _, isChecked ->
            prefs.edit().putBoolean(KEY_SIM1_ONLY, isChecked).apply()
        }

        switchAutoVolume.setOnCheckedChangeListener { _, isChecked ->
            prefs.edit().putBoolean(KEY_AUTO_RING_VOLUME, isChecked).apply()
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
                    prefs.edit().putInt(KEY_SLEEP_VOLUME_PERCENT, pct).apply()
                }
            }

            override fun onStartTrackingTouch(seekBar: SeekBar?) {}

            override fun onStopTrackingTouch(seekBar: SeekBar?) {
                val pct = ((seekBar?.progress ?: 30) + 10).coerceIn(10, 100)
                prefs.edit().putInt(KEY_SLEEP_VOLUME_PERCENT, pct).apply()
                if (prefs.getBoolean(KEY_ENABLED, false) && prefs.getBoolean(KEY_AUTO_RING_VOLUME, true)) {
                    DndUtils.setRingVolumePercent(this@MainActivity, pct)
                }
            }
        })

        seekAwakeVolume.setOnSeekBarChangeListener(object : SeekBar.OnSeekBarChangeListener {
            override fun onProgressChanged(seekBar: SeekBar?, progress: Int, fromUser: Boolean) {
                val pct = (progress + 10).coerceIn(10, 100)
                tvAwakeVolumeValue.text = "${pct}%"
                if (fromUser) {
                    prefs.edit().putInt(KEY_AWAKE_VOLUME_PERCENT, pct).apply()
                }
            }

            override fun onStartTrackingTouch(seekBar: SeekBar?) {}
            override fun onStopTrackingTouch(seekBar: SeekBar?) {}
        })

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
                .remove(KEY_SOUND_URI)
                .remove(KEY_SOUND_NAME)
                .apply()
            Toast.makeText(this, "صدای پیش‌فرض بازیابی شد", Toast.LENGTH_SHORT).show()
            updateStatusUi()
        }

        findViewById<Button>(R.id.btnTestAlert).setOnClickListener {
            CallAlertService.triggerAlert(this, "تست آلارم")
        }

        findViewById<Button>(R.id.btnStopAlert).setOnClickListener {
            CallAlertService.stopAlert(this)
        }

        findViewById<LinearLayout>(R.id.rowRuntimePerms).setOnClickListener {
            requestRequiredPermissions()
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

        findViewById<LinearLayout>(R.id.rowMiuiSettings).setOnClickListener {
            openMiuiOrAppDetails()
        }

        findViewById<TextView>(R.id.btnClearLog).setOnClickListener {
            CallLogStore.clear(this)
            updateStatusUi()
        }

        updateStatusUi()
    }

    override fun onResume() {
        super.onResume()
        val prefs = getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val enabled = prefs.getBoolean(KEY_ENABLED, false)
        if (switchEnable.isChecked != enabled) {
            suppressMasterSwitchListener = true
            switchEnable.isChecked = enabled
            suppressMasterSwitchListener = false
        }
        updateStatusUi()
    }

    private fun openStandardRingtonePicker() {
        val prefs = getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val existingUriStr = prefs.getString(KEY_SOUND_URI, null)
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

    private fun openMiuiOrAppDetails() {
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
                    "از این پس هر وقت خواستید بخوابید، فقط کافیست همین یک دکمه را بزنید تا هم DND گوشی روشن شود و هم پایش تماس ناشناس شروع شود."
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

    private fun requiredPermissions(): List<String> {
        val perms = mutableListOf(
            Manifest.permission.READ_PHONE_STATE,
            Manifest.permission.READ_CALL_LOG,
            Manifest.permission.READ_CONTACTS
        )
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            perms.add(Manifest.permission.POST_NOTIFICATIONS)
        }
        return perms
    }

    private fun requestRequiredPermissions() {
        val missing = requiredPermissions().filter {
            ContextCompat.checkSelfPermission(this, it) != PackageManager.PERMISSION_GRANTED
        }
        if (missing.isEmpty()) {
            Toast.makeText(this, "همه دسترسی‌ها فعال هستند", Toast.LENGTH_SHORT).show()
        } else {
            permissionLauncher.launch(missing.toTypedArray())
        }
    }

    private fun updateStatusUi() {
        val prefs = getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val enabled = prefs.getBoolean(KEY_ENABLED, false)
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
            tvServiceSub.text = "تماس‌های ناشناس در DND با آلارم پخش می‌شوند"
        } else {
            tvServiceTitle.text = "سرویس خاموش است"
            tvServiceSub.text = "در طول روز در پس‌زمینه اجرا نمی‌شود"
        }

        val missing = requiredPermissions().filter {
            ContextCompat.checkSelfPermission(this, it) != PackageManager.PERMISSION_GRANTED
        }
        if (missing.isEmpty()) {
            tvPermRuntimeStatus.text = "همه دسترسی‌ها تایید شده است"
            badgeRuntimePerms.text = "فعال"
            badgeRuntimePerms.setTextColor(Color.parseColor("#0F766E"))
        } else {
            tvPermRuntimeStatus.text = "ناقص: ${missing.joinToString { it.substringAfterLast('.') }}"
            badgeRuntimePerms.text = "نیاز به تایید"
            badgeRuntimePerms.setTextColor(Color.parseColor("#DC2626"))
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
            tvPermOverlayStatus.text = "برای روشن شدن صفحه روی شیائومی لمس کنید"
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

        val soundName = prefs.getString(KEY_SOUND_NAME, null)
        val soundUri = prefs.getString(KEY_SOUND_URI, null)
        tvSoundPath.text = when {
            !soundName.isNullOrBlank() -> "صدای انتخابی: $soundName"
            !soundUri.isNullOrBlank() -> "فایل صوتی سفارشی انتخاب شده"
            else -> "صدای پیش‌فرض آلارم سیستم"
        }

        tvEventLog.text = CallLogStore.readAll(this)
    }
}
