package com.muftiabdussabur.crm

import android.Manifest
import android.app.Application
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import com.muftiabdussabur.crm.sms.ParsedTxn
import com.muftiabdussabur.crm.sms.Provider
import com.muftiabdussabur.crm.sync.SyncWorker
import java.text.NumberFormat
import java.util.Locale

class App : Application() {
    override fun onCreate() {
        super.onCreate()
        Notifier.channels(this)
        SyncWorker.schedule(this)
    }
}

object Notifier {
    private const val CH_TXN = "txn"
    private const val CH_CRM = "crm"

    fun channels(ctx: Context) {
        if (Build.VERSION.SDK_INT < 26) return
        val nm = ctx.getSystemService(NotificationManager::class.java)
        nm.createNotificationChannel(NotificationChannel(CH_TXN, "নতুন লেনদেন (SMS)", NotificationManager.IMPORTANCE_DEFAULT))
        nm.createNotificationChannel(NotificationChannel(CH_CRM, "CRM নোটিফিকেশন", NotificationManager.IMPORTANCE_HIGH))
    }

    private fun allowed(ctx: Context) = Build.VERSION.SDK_INT < 33 ||
        ContextCompat.checkSelfPermission(ctx, Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED

    private fun open(ctx: Context, path: String, req: Int): PendingIntent {
        val i = Intent(ctx, MainActivity::class.java).apply {
            putExtra(MainActivity.EXTRA_PATH, path)
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP)
        }
        return PendingIntent.getActivity(ctx, req, i, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
    }

    fun money(x: Double): String = "৳" + NumberFormat.getNumberInstance(Locale.US).apply { maximumFractionDigits = 2 }.format(x)

    fun newTxn(ctx: Context, id: Long, p: Provider, t: ParsedTxn) {
        if (!allowed(ctx)) return
        val title = (if (t.type.incoming) "+" else "−") + money(t.amount) + " · " + p.label + " · " + t.type.label
        val body = "TrxID ${t.trxId}" + (t.counterparty?.let { " · $it" } ?: "")
        val n = NotificationCompat.Builder(ctx, CH_TXN)
            .setSmallIcon(R.drawable.ic_stat)
            .setContentTitle(title).setContentText(body)
            .setContentIntent(open(ctx, "/admin/sms", (id % 100000).toInt()))
            .setAutoCancel(true).build()
        try { NotificationManagerCompat.from(ctx).notify(("t$id").hashCode(), n) } catch (_: SecurityException) {}
    }

    fun crm(ctx: Context, id: Long, title: String, body: String, url: String) {
        if (!allowed(ctx)) return
        val path = if (url.startsWith("/")) url else "/notifications"
        val n = NotificationCompat.Builder(ctx, CH_CRM)
            .setSmallIcon(R.drawable.ic_stat)
            .setContentTitle(title).setContentText(body)
            .setStyle(NotificationCompat.BigTextStyle().bigText(body))
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setContentIntent(open(ctx, path, 100000 + (id % 100000).toInt()))
            .setAutoCancel(true).build()
        try { NotificationManagerCompat.from(ctx).notify(("n$id").hashCode(), n) } catch (_: SecurityException) {}
    }
}
