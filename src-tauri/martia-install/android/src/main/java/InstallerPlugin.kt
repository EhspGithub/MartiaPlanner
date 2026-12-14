package app.martia.install

import android.app.Activity
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import androidx.core.content.FileProvider
import androidx.core.content.pm.PackageInfoCompat
import app.tauri.annotation.Command
import app.tauri.annotation.TauriPlugin
import app.tauri.plugin.Invoke
import app.tauri.plugin.Plugin
import java.io.File

class UpdateProvider : FileProvider()

@TauriPlugin
class InstallerPlugin(private val activity: Activity) : Plugin(activity) {
    @Command
    fun install(invoke: Invoke) {
        try {
            val pm = activity.packageManager
            val id = activity.packageName
            val file = File(activity.cacheDir, "martia-updates/update.apk")
            val apk = requireNotNull(pm.getPackageArchiveInfo(file.path, 0))
            val current = pm.getPackageInfo(id, 0)
            require(apk.packageName == id &&
                PackageInfoCompat.getLongVersionCode(apk) > PackageInfoCompat.getLongVersionCode(current))
            if (Build.VERSION.SDK_INT >= 26 && !pm.canRequestPackageInstalls()) {
                activity.startActivity(Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:$id")))
                invoke.resolveObject("permission")
                return
            }
            val uri = FileProvider.getUriForFile(activity, "$id.martia.updates", file)
            activity.startActivity(Intent(Intent.ACTION_VIEW)
                .setDataAndType(uri, "application/vnd.android.package-archive")
                .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION))
            invoke.resolveObject("opened")
        } catch (e: Exception) {
            invoke.reject("installer")
        }
    }
}
