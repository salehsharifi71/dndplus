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
        const val KEY_SOUND_URI = "custom_sound_uri"
    }

    private lateinit var tvStatus: TextView
    private lateinit var tvPermissions: TextView
    private lateinit var tvSoundPath: TextView
    private lateinit var switchEnable: SwitchMaterial

    private val permissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestMultiplePermissions()
    ) {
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
        switchEnable = findViewById(R.id.switchEnable)

        val prefs = getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        switchEnable.isChecked = prefs.getBoolean(KEY_ENABLED, true)
        switchEnable.setOnCheckedChangeListener { _, isChecked ->
            prefs.edit().putBoolean(KEY_ENABLED, isChecked).apply()
            updateStatusUi()
        }

        findViewById<Button>(R.id.btnGrantPermissions).setOnClickListener {
            requestRequiredPermissions()
        }

        findViewById<Button>(R.id.btnPickSound).setOnClickListener {
            pickAudioLauncher.launch(arrayOf("audio/*"))
        }

        findViewById<Button>(R.id.btnTestAlert).setOnClickListener {
            AlertForegroundService.start(this, "تست آلارم (ناشناس)")
        }

        findViewById<Button>(R.id.btnStopAlert).setOnClickListener {
            AlertForegroundService.stop(this)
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
        tvStatus.text = if (enabled) {
            "سرویس فعال است • وضعیت فعلی DND: $dndState"
        } else {
            "سرویس متوقف است • وضعیت فعلی DND: $dndState"
        }

        val missing = requiredPermissions().filter {
            ContextCompat.checkSelfPermission(this, it) != PackageManager.PERMISSION_GRANTED
        }
        tvPermissions.text = if (missing.isEmpty()) {
            "دسترسی‌های Phone، Call Log و Contacts کامل است."
        } else {
            "دسترسی‌های ناقص: ${missing.joinToString { it.substringAfterLast('.') }}"
        }

        val soundUri = prefs.getString(KEY_SOUND_URI, null)
        tvSoundPath.text = if (soundUri.isNullOrBlank()) {
            "صدای فعلی: res/raw/fairyland یا زنگ آلارم پیش‌فرض"
        } else {
            "صدای سفارشی انتخاب شده: $soundUri"
        }
    }
}
