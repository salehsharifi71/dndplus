package com.dndplus.callalert

import android.Manifest
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import android.widget.Button
import android.widget.TextView
import android.widget.Toast
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import com.google.android.material.switchmaterial.SwitchMaterial

class MainActivity : AppCompatActivity() {

    companion object {
        const val PREFS_NAME = "dnd_plus_prefs"
        const val KEY_ENABLED = "service_enabled"
        const val KEY_SIM1_ONLY = "sim1_only"
        const val KEY_SOUND_URI = "custom_sound_uri"
    }

    private lateinit var tvStatus: TextView
    private lateinit var tvPermissions: TextView
    private lateinit var tvSoundPath: TextView
    private lateinit var tvEventLog: TextView
    private lateinit var switchEnable: SwitchMaterial
    private lateinit var switchSim1Only: SwitchMaterial

    private val permissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestMultiplePermissions()
    ) {
        updateStatusUi()
        if (switchEnable.isChecked) {
            CallAlertService.startMonitor(this)
        }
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
            getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
                .edit()
                .putString(KEY_SOUND_URI, uri.toString())
                .apply()
            Toast.makeText(this, "صدای آلارم دلخواه ذخیره شد", Toast.LENGTH_SHORT).show()
            updateStatusUi()
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main)

        tvStatus = findViewById(R.id.tvStatus)
        tvPermissions = findViewById(R.id.tvPermissions)
        tvSoundPath = findViewById(R.id.tvSoundPath)
        tvEventLog = findViewById(R.id.tvEventLog)
        switchEnable = findViewById(R.id.switchEnable)
        switchSim1Only = findViewById(R.id.switchSim1Only)

        val prefs = getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val isEnabled = prefs.getBoolean(KEY_ENABLED, true)
        switchEnable.isChecked = isEnabled
        switchSim1Only.isChecked = prefs.getBoolean(KEY_SIM1_ONLY, false)

        if (isEnabled) {
            CallAlertService.startMonitor(this)
        }

        switchEnable.setOnCheckedChangeListener { _, isChecked ->
            prefs.edit().putBoolean(KEY_ENABLED, isChecked).apply()
            if (isChecked) {
                CallAlertService.startMonitor(this)
            } else {
                CallAlertService.stopMonitor(this)
            }
            updateStatusUi()
        }

        switchSim1Only.setOnCheckedChangeListener { _, isChecked ->
            prefs.edit().putBoolean(KEY_SIM1_ONLY, isChecked).apply()
        }

        findViewById<Button>(R.id.btnGrantPermissions).setOnClickListener {
            requestRequiredPermissions()
        }

        findViewById<Button>(R.id.btnOverlayPermission).setOnClickListener {
            val intent = Intent(
                Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
                Uri.parse("package:$packageName")
            )
            startActivity(intent)
        }

        findViewById<Button>(R.id.btnPickSound).setOnClickListener {
            pickAudioLauncher.launch(arrayOf("audio/*"))
        }

        findViewById<Button>(R.id.btnTestAlert).setOnClickListener {
            CallAlertService.triggerAlert(this, "تست آلارم (ناشناس)")
        }

        findViewById<Button>(R.id.btnStopAlert).setOnClickListener {
            CallAlertService.stopAlert(this)
        }

        findViewById<Button>(R.id.btnMiuiBattery).setOnClickListener {
            val intent = Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS).apply {
                data = Uri.fromParts("package", packageName, null)
            }
            startActivity(intent)
        }

        updateStatusUi()
    }

    override fun onResume() {
        super.onResume()
        updateStatusUi()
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
        val enabled = prefs.getBoolean(KEY_ENABLED, true)
        val dndState = DndUtils.getDndLabel(this)
        val canOverlay = Settings.canDrawOverlays(this)

        tvStatus.text = if (enabled) {
            "سرویس پایش فعال است • DND: $dndState"
        } else {
            "سرویس متوقف است • DND: $dndState"
        }

        val missing = requiredPermissions().filter {
            ContextCompat.checkSelfPermission(this, it) != PackageManager.PERMISSION_GRANTED
        }
        val permText = if (missing.isEmpty()) {
            "دسترسی‌های Phone، Call Log و Contacts کامل است."
        } else {
            "دسترسی‌های ناقص: ${missing.joinToString { it.substringAfterLast('.') }}"
        }
        val overlayText = if (canOverlay) {
            "نمایش روی برنامه‌های دیگر: فعال"
        } else {
            "نمایش روی برنامه‌های دیگر: غیرفعال (دکمه ۲ را بزنید)"
        }
        tvPermissions.text = "$permText\n$overlayText"

        val soundUri = prefs.getString(KEY_SOUND_URI, null)
        tvSoundPath.text = if (soundUri.isNullOrBlank()) {
            "صدای فعلی: res/raw/fairyland یا زنگ آلارم پیش‌فرض"
        } else {
            "صدای سفارشی انتخاب شده: $soundUri"
        }

        tvEventLog.text = CallLogStore.readAll(this)
    }
}
