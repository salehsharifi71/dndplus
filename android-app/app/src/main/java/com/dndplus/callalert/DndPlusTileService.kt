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
        val currentlyEnabled = AppPrefs.isEnabled(this)
        val nextEnabled = !currentlyEnabled

        DndUtils.applySleepMode(applicationContext, enableSleep = nextEnabled)
        refreshTileState()
    }

    private fun refreshTileState() {
        val tile = qsTile ?: return
        val isEnabled = AppPrefs.isEnabled(this)

        tile.state = if (isEnabled) Tile.STATE_ACTIVE else Tile.STATE_INACTIVE
        tile.label = "DND Plus"
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            val isEn = AppPrefs.getAppLanguage(this) == AppPrefs.LANG_EN
            tile.subtitle = when {
                isEnabled && isEn -> "Sleep Mode Active"
                isEnabled -> "حالت خواب فعال"
                isEn -> "Off"
                else -> "خاموش"
            }
        }
        tile.updateTile()
    }
}
