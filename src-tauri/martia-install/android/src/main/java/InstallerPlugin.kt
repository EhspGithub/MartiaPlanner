package app.martia.install

import android.app.Activity
import android.app.NotificationChannel
import android.app.NotificationManager
import androidx.core.app.NotificationManagerCompat
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import androidx.core.content.FileProvider
import androidx.core.content.pm.PackageInfoCompat
import app.tauri.annotation.Command
import app.tauri.annotation.InvokeArg
import app.tauri.annotation.TauriPlugin
import app.tauri.plugin.Invoke
import app.tauri.plugin.Plugin
import java.io.File

class UpdateProvider : FileProvider()

@InvokeArg
class AlertArgs { lateinit var action: String }

@TauriPlugin
class InstallerPlugin(private val activity: Activity) : Plugin(activity) {
    @Command
    fun performanceAlert(invoke: Invoke) {
        activity.runOnUiThread {
            try {
                val action = invoke.parseArgs(AlertArgs::class.java).action
                val channel = "student_performance"
                val manager = activity.getSystemService(Activity.NOTIFICATION_SERVICE) as NotificationManager
                if (Build.VERSION.SDK_INT >= 26) {
                    manager.createNotificationChannel(NotificationChannel(channel, "عملکرد دانش‌آموز", NotificationManager.IMPORTANCE_DEFAULT))
                }
                val allowed = NotificationManagerCompat.from(activity).areNotificationsEnabled() &&
                    (Build.VERSION.SDK_INT < 26 || manager.getNotificationChannel(channel)?.importance != NotificationManager.IMPORTANCE_NONE)
                val prefs = activity.getSharedPreferences("performanceAlerts", 0)
                if (action == "unbind") {
                    prefs.edit().remove("binding").apply()
                    invoke.resolveObject("disabled")
                    return@runOnUiThread
                }
                if (action.startsWith("bind:") && allowed) {
                    val binding = ParentMessaging.digest(action.removePrefix("bind:"))
                    prefs.edit().putString("binding", binding).apply()
                    com.google.firebase.messaging.FirebaseMessaging.getInstance().token.addOnCompleteListener { task ->
                        if (task.isSuccessful) invoke.resolveObject(binding + ":" + task.result)
                        else invoke.reject("FCM unavailable")
                    }
                    return@runOnUiThread
                }
                if (action == "settings" && (allowed || prefs.getBoolean("asked", false))) {
                    val intent = if (Build.VERSION.SDK_INT >= 26) {
                        Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, activity.packageName)
                    } else Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + activity.packageName))
                    activity.startActivity(intent)
                } else if (!allowed && Build.VERSION.SDK_INT >= 33 && (action == "settings" ||
                    (action == "enable" && !prefs.getBoolean("asked", false)))) {
                    prefs.edit().putBoolean("asked", true).apply()
                    activity.requestPermissions(arrayOf("android.permission.POST_NOTIFICATIONS"), 6301)
                } else if (allowed && action.startsWith("notify:")) {
                    ParentMessaging.show(activity, ParentMessaging.digest(action.removePrefix("notify:")))
                }
                invoke.resolveObject(if (allowed) "enabled" else "disabled")
            } catch (e: Exception) { invoke.reject("notification") }
        }
    }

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
