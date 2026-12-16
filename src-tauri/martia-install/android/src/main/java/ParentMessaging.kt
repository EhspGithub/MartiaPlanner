package app.martia.install

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import com.google.firebase.messaging.FirebaseMessagingService
import com.google.firebase.messaging.RemoteMessage
import java.security.MessageDigest

class ParentMessaging : FirebaseMessagingService() {
    override fun onMessageReceived(message: RemoteMessage) {
        val binding = message.data["binding"] ?: return
        val event = message.data["event"] ?: return
        val prefs = getSharedPreferences("performanceAlerts", 0)
        if (binding.isNotEmpty() && binding == prefs.getString("binding", null)) {
            show(this, event)
        }
    }

    companion object {
        fun digest(value: String) = MessageDigest.getInstance("SHA-256")
            .digest(value.toByteArray()).joinToString("") { "%02x".format(it) }

        @Synchronized
        fun show(context: Context, event: String) {
            if (!NotificationManagerCompat.from(context).areNotificationsEnabled()) return
            val prefs = context.getSharedPreferences("performanceAlerts", 0)
            val seen = prefs.getString("seen", "")!!.split(",").filter { it.isNotEmpty() }
            if (event in seen) return
            val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            val channel = "student_performance"
            if (Build.VERSION.SDK_INT >= 26) {
                manager.createNotificationChannel(NotificationChannel(channel, "عملکرد دانش‌آموز", NotificationManager.IMPORTANCE_DEFAULT))
                if (manager.getNotificationChannel(channel)?.importance == NotificationManager.IMPORTANCE_NONE) return
            }
            val intent = context.packageManager.getLaunchIntentForPackage(context.packageName) ?: return
            val tap = PendingIntent.getActivity(context, 6301, intent, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
            val notice = NotificationCompat.Builder(context, channel)
                .setSmallIcon(android.R.drawable.ic_dialog_info).setContentTitle("M Planner")
                .setContentText("عملکرد جدید دانش‌آموز ثبت شد.")
                .setVisibility(NotificationCompat.VISIBILITY_PRIVATE)
                .setContentIntent(tap).setAutoCancel(true).build()
            try {
                manager.notify(6301, notice)
                prefs.edit().putString("seen", (seen + event).takeLast(128).joinToString(",")).apply()
            } catch (_: SecurityException) { /* Android notification permission revoked */ }
        }
    }
}
