package com.muftiabdussabur.crm.data

import android.content.Context
import android.content.SharedPreferences
import com.muftiabdussabur.crm.sms.Provider

/** অ্যাপের ছোট সেটিংস। ডিভাইস কি (key) শুধু এই অ্যাপের ব্যক্তিগত জায়গায় থাকে। */
class Prefs(ctx: Context) {
    private val sp: SharedPreferences = ctx.applicationContext.getSharedPreferences("mas", Context.MODE_PRIVATE)

    var deviceKey: String?
        get() = sp.getString("device_key", null)
        set(v) = sp.edit().putString("device_key", v).apply()

    val paired get() = !deviceKey.isNullOrBlank()

    var lastSync: Long
        get() = sp.getLong("last_sync", 0)
        set(v) = sp.edit().putLong("last_sync", v).apply()

    /** ইনবক্স শেষ কবে পর্যন্ত মিলিয়ে দেখা হয়েছে (0 = এখনো হয়নি) */
    var lastScan: Long
        get() = sp.getLong("last_scan", 0)
        set(v) = sp.edit().putLong("last_scan", v).apply()

    var lastInboxId: Long
        get() = sp.getLong("inbox_id", 0)
        set(v) = sp.edit().putLong("inbox_id", v).apply()

    var notifyNewTxn: Boolean
        get() = sp.getBoolean("notify_txn", true)
        set(v) = sp.edit().putBoolean("notify_txn", v).apply()

    var crmNotifications: Boolean
        get() = sp.getBoolean("crm_notify", true)
        set(v) = sp.edit().putBoolean("crm_notify", v).apply()

    var revoked: Boolean
        get() = sp.getBoolean("revoked", false)
        set(v) = sp.edit().putBoolean("revoked", v).apply()

    fun isEnabled(p: Provider) = sp.getBoolean("prov_" + p.code, true)
    fun setEnabled(p: Provider, on: Boolean) = sp.edit().putBoolean("prov_" + p.code, on).apply()

    fun unpair() = sp.edit().remove("device_key").remove("inbox_id").putBoolean("revoked", false).apply()
}
