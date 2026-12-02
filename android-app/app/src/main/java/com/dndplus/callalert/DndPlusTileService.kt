package com.dndplus.callalert

import android.content.ComponentName
import android.content.Context
import android.os.Build
import android.service.quicksettings.Tile
import android.service.quicksettings.TileService

class DndPlusTileService : TileService() {

    companion object {
        fun requestSync(context: Context) {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
                try {
                    requestListeningState(
                        context,
                        ComponentName(context, DndPlusTileService::class.java)
                    )
                } catch (_: Exception) {
                }
            }
        }
    }

    override fun onStartListening() {
        super.onStartListening()
        refreshTileState()
    }

    override fun onClick() {
        super.onClick()
        val prefs = getSharedPreferences(MainActivity.PREFS_NAME, Context.MODE_PRIVATE)
        val currentlyEnabled = prefs.getBoolean(MainActivity.KEY_ENABLED, false)
        val nextEnabled = !currentlyEnabled

        prefs.edit().putBoolean(MainActivity.KEY_ENABLED, nextEnabled).apply()

        if (nextEnabled) {
            CallAlertService.startMonitor(applicationContext)
        } else {
            CallAlertService.stopMonitor(applicationContext)
        }

        val syncSystemDnd = prefs.getBoolean(MainActivity.KEY_SYNC_SYSTEM_DND, true)
        if (syncSystemDnd) {
            DndUtils.setSystemDnd(applicationContext, enableDnd = nextEnabled)
        }

        refreshTileState()
    }

    private fun refreshTileState() {
        val tile = qsTile ?: return
        val prefs = getSharedPreferences(MainActivity.PREFS_NAME, Context.MODE_PRIVATE)
        val isEnabled = prefs.getBoolean(MainActivity.KEY_ENABLED, false)

        tile.state = if (isEnabled) Tile.STATE_ACTIVE else Tile.STATE_INACTIVE
        tile.label = "DND Plus"
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            tile.subtitle = if (isEnabled) "حالت خواب فعال" else "خاموش"
        }
        tile.updateTile()
    }
}
