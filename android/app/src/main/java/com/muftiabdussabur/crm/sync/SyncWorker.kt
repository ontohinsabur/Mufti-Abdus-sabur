package com.muftiabdussabur.crm.sync

import android.content.Context
import androidx.work.BackoffPolicy
import androidx.work.Constraints
import androidx.work.CoroutineWorker
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.ExistingWorkPolicy
import androidx.work.NetworkType
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import com.muftiabdussabur.crm.BuildConfig
import com.muftiabdussabur.crm.Notifier
import com.muftiabdussabur.crm.data.AppDb
import com.muftiabdussabur.crm.data.Prefs
import com.muftiabdussabur.crm.sms.SmsProcessor
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.TimeUnit

class AuthException : IOException("invalid_device")

object Api {
    fun post(path: String, body: JSONObject): JSONObject {
        val c = URL(BuildConfig.CRM_URL + path).openConnection() as HttpURLConnection
        try {
            c.requestMethod = "POST"
            c.connectTimeout = 15_000
            c.readTimeout = 30_000
            c.doOutput = true
            c.setRequestProperty("Content-Type", "application/json; charset=utf-8")
            c.setRequestProperty("User-Agent", "MASCRMApp/" + BuildConfig.VERSION_NAME)
            c.outputStream.use { it.write(body.toString().toByteArray(Charsets.UTF_8)) }
            val code = c.responseCode
            if (code == 401) throw AuthException()
            if (code !in 200..299) throw IOException("HTTP $code")
            return JSONObject(c.inputStream.bufferedReader().use { it.readText() })
        } finally {
            c.disconnect()
        }
    }
}

/** ফোনে জমা লেনদেন CRM-এ পাঠায়, আর অ্যাডমিনের নতুন নোটিফিকেশন নিয়ে আসে। ইন্টারনেট না থাকলে পরে আবার চেষ্টা করে। */
class SyncWorker(ctx: Context, params: WorkerParameters) : CoroutineWorker(ctx, params) {

    override suspend fun doWork(): Result = withContext(Dispatchers.IO) {
        val prefs = Prefs(applicationContext)
        val key = prefs.deviceKey ?: return@withContext Result.success()
        val dao = AppDb.get(applicationContext).txn()
        // ০) বাদ পড়া SMS ইনবক্স থেকে ধরা; এখানে সমস্যা হলেও বাকি সিঙ্ক চলবে
        try { SmsProcessor.catchUp(applicationContext) } catch (e: CancellationException) { throw e } catch (_: Exception) {}
        try {
            // ১) লেনদেন পাঠানো (১০০টি করে)
            for (round in 0 until 20) {
                val batch = dao.unsynced(100)
                if (batch.isEmpty()) break
                val rows = JSONArray()
                batch.forEach { t ->
                    rows.put(JSONObject().apply {
                        put("local_id", t.id.toString())
                        put("provider", t.provider)
                        put("type", t.type)
                        put("amount", t.amount)
                        put("trx_id", t.trxId)
                        put("counterparty", t.counterparty ?: JSONObject.NULL)
                        put("fee", t.fee ?: JSONObject.NULL)
                        put("balance", t.balance ?: JSONObject.NULL)
                        put("sender", t.sender ?: JSONObject.NULL)
                        put("body", t.body ?: JSONObject.NULL)
                        put("manual", t.manual)
                        put("sms_at_ms", t.smsAt)
                    })
                }
                val res = Api.post("/api/sms/ingest", JSONObject().put("key", key).put("rows", rows))
                val done = res.optJSONArray("done") ?: JSONArray()
                val ids = (0 until done.length()).mapNotNull { done.optString(it).toLongOrNull() }
                if (ids.isEmpty()) return@withContext Result.retry()
                dao.markSynced(ids)
            }
            prefs.lastSync = System.currentTimeMillis()

            // ২) CRM নোটিফিকেশন
            if (prefs.crmNotifications) {
                val res = Api.post("/api/sms/inbox", JSONObject().put("key", key).put("after", prefs.lastInboxId))
                val items = res.optJSONArray("items") ?: JSONArray()
                var maxId = prefs.lastInboxId
                val first = prefs.lastInboxId == 0L
                for (i in 0 until items.length()) {
                    val n = items.getJSONObject(i)
                    val id = n.optLong("id")
                    if (!first) Notifier.crm(applicationContext, id, n.optString("title"), n.optString("body"), n.optString("url"))
                    if (id > maxId) maxId = id
                }
                if (first && maxId == 0L) maxId = 1 // কোনো নোটিফিকেশন না থাকলেও শুরু চিহ্নিত
                prefs.lastInboxId = maxId
            }
            prefs.revoked = false
            Result.success()
        } catch (e: AuthException) {
            prefs.revoked = true // CRM থেকে ফোন বন্ধ করা হয়েছে
            Result.success()
        } catch (e: Exception) {
            if (runAttemptCount < 8) Result.retry() else Result.failure()
        }
    }

    companion object {
        private val net = Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build()

        fun now(ctx: Context) {
            val req = OneTimeWorkRequestBuilder<SyncWorker>()
                .setConstraints(net)
                .setBackoffCriteria(BackoffPolicy.EXPONENTIAL, 30, TimeUnit.SECONDS)
                .build()
            WorkManager.getInstance(ctx).enqueueUniqueWork("sms-sync-now", ExistingWorkPolicy.REPLACE, req)
        }

        fun schedule(ctx: Context) {
            val req = PeriodicWorkRequestBuilder<SyncWorker>(15, TimeUnit.MINUTES).setConstraints(net).build()
            WorkManager.getInstance(ctx).enqueueUniquePeriodicWork("sms-sync", ExistingPeriodicWorkPolicy.KEEP, req)
        }
    }
}
