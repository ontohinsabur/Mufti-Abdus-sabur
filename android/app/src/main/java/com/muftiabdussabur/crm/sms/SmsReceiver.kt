package com.muftiabdussabur.crm.sms

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.provider.Telephony
import com.muftiabdussabur.crm.sync.SyncWorker
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch

/**
 * নতুন SMS এলে Android এটাকে ডাকে — অ্যাপ বন্ধ থাকলেও।
 * শুধু অনুমোদিত provider-এর sender যাচাই করে কাজ করে; বাকি সব SMS সঙ্গে সঙ্গে উপেক্ষা।
 */
class SmsReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action != Telephony.Sms.Intents.SMS_RECEIVED_ACTION) return
        val msgs = try { Telephony.Sms.Intents.getMessagesFromIntent(intent) } catch (_: Exception) { null } ?: return
        if (msgs.isEmpty()) return

        // লম্বা SMS কয়েক টুকরো হয়ে আসে — sender অনুযায়ী জোড়া লাগানো
        val grouped = linkedMapOf<String, Pair<StringBuilder, Long>>()
        msgs.forEach { m ->
            val from = m?.originatingAddress ?: m?.displayOriginatingAddress ?: return@forEach
            if (Provider.bySender(from) == null) return@forEach
            val e = grouped.getOrPut(from) { StringBuilder() to m.timestampMillis }
            e.first.append(m.messageBody ?: "")
        }
        if (grouped.isEmpty()) return

        val app = context.applicationContext
        val pending = goAsync()
        CoroutineScope(SupervisorJob() + Dispatchers.IO).launch {
            try {
                var any = false
                grouped.forEach { (from, v) ->
                    val at = if (v.second > 0) v.second else System.currentTimeMillis()
                    if (SmsProcessor.handle(app, from, v.first.toString(), at)) any = true
                }
                if (any) SyncWorker.now(app)
            } catch (_: Exception) {
                // কোনো অবস্থাতেই অ্যাপ ক্র্যাশ করবে না
            } finally {
                pending.finish()
            }
        }
    }
}
