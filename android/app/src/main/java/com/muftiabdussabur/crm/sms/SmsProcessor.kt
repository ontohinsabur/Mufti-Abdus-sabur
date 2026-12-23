package com.muftiabdussabur.crm.sms

import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import android.provider.Telephony
import androidx.core.content.ContextCompat
import com.muftiabdussabur.crm.Notifier
import com.muftiabdussabur.crm.data.AppDb
import com.muftiabdussabur.crm.data.FailureEntity
import com.muftiabdussabur.crm.data.Prefs
import com.muftiabdussabur.crm.data.TxnEntity
import com.muftiabdussabur.crm.sync.SyncWorker

object SmsProcessor {

    fun hasPermission(ctx: Context) =
        ContextCompat.checkSelfPermission(ctx, Manifest.permission.RECEIVE_SMS) == PackageManager.PERMISSION_GRANTED

    /**
     * একটি SMS প্রক্রিয়া করে। অনুমোদিত provider-এর sender না হলে সঙ্গে সঙ্গে বাদ — বডিও পড়া হয় না।
     * @return নতুন লেনদেন সংরক্ষণ হলে true
     */
    suspend fun handle(ctx: Context, sender: String?, body: String, smsAt: Long, notify: Boolean = true): Boolean {
        val provider = Provider.bySender(sender) ?: return false
        val prefs = Prefs(ctx)
        if (!prefs.isEnabled(provider)) return false
        val db = AppDb.get(ctx)
        return when (val r = SmsParser.parse(provider, body)) {
            is ParseResult.Success -> {
                val t = r.txn
                val id = db.txn().insert(
                    TxnEntity(
                        provider = provider.code, type = t.type.code, amount = t.amount, trxId = t.trxId,
                        counterparty = t.counterparty, fee = t.fee, balance = t.balance,
                        sender = sender, body = body.take(800), smsAt = smsAt,
                    )
                )
                if (id > 0 && notify && prefs.notifyNewTxn) Notifier.newTxn(ctx, id, provider, t)
                id > 0
            }
            is ParseResult.Failed -> {
                db.failure().insert(
                    FailureEntity(provider = provider.code, sender = sender ?: "", body = body.take(800), bodyHash = body.hashCode(), smsAt = smsAt, reason = r.reason)
                )
                false
            }
            is ParseResult.Ignored -> false
        }
    }

    /** ইনবক্সে আগে থেকে থাকা SMS থেকে (শেষ [days] দিনের) লেনদেন আনে */
    suspend fun importInbox(ctx: Context, days: Int = 30): Int {
        if (ContextCompat.checkSelfPermission(ctx, Manifest.permission.READ_SMS) != PackageManager.PERMISSION_GRANTED) return -1
        val added = scan(ctx, System.currentTimeMillis() - days * 86_400_000L) { false }
        if (added > 0) SyncWorker.now(ctx)
        return added
    }

    /**
     * ফোন অ্যাপকে ঘুম পাড়িয়ে রাখলে SMS আসার খবর (broadcast) হারিয়ে যেতে পারে। তাই প্রতি সিঙ্কে ইনবক্স
     * মিলিয়ে বাদ পড়া লেনদেন ধরা হয়। একই TrxID দুবার বসে না। SyncWorker-এর ভেতর থেকে চলে, তাই এখানে সিঙ্ক ডাকা হয় না।
     */
    suspend fun catchUp(ctx: Context): Int {
        if (ContextCompat.checkSelfPermission(ctx, Manifest.permission.READ_SMS) != PackageManager.PERMISSION_GRANTED) return -1
        val prefs = Prefs(ctx)
        val now = System.currentTimeMillis()
        val oldest = now - 30 * 86_400_000L
        val since = if (prefs.lastScan > 0) maxOf(oldest, minOf(prefs.lastScan, now) - 6 * 3_600_000L) else oldest
        val added = scan(ctx, since) { it > now - 86_400_000L }
        prefs.lastScan = now
        return added
    }

    private suspend fun scan(ctx: Context, since: Long, notify: (Long) -> Boolean): Int {
        var added = 0
        val cols = arrayOf(Telephony.Sms.ADDRESS, Telephony.Sms.BODY, Telephony.Sms.DATE)
        ctx.contentResolver.query(
            Telephony.Sms.Inbox.CONTENT_URI, cols, "${Telephony.Sms.DATE} > ?", arrayOf(since.toString()), "${Telephony.Sms.DATE} ASC"
        )?.use { c ->
            while (c.moveToNext()) {
                val addr = c.getString(0)
                if (Provider.bySender(addr) == null) continue // অন্য কারো SMS পড়া হয় না
                val body = c.getString(1) ?: continue
                val at = c.getLong(2)
                if (handle(ctx, addr, body, at, notify = notify(at))) added++
            }
        }
        return added
    }
}
