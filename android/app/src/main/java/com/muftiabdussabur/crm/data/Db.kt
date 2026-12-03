package com.muftiabdussabur.crm.data

import android.content.Context
import androidx.room.Dao
import androidx.room.Database
import androidx.room.Delete
import androidx.room.Entity
import androidx.room.Index
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.PrimaryKey
import androidx.room.Query
import androidx.room.Room
import androidx.room.RoomDatabase
import androidx.room.Update
import kotlinx.coroutines.flow.Flow

/** একটি লেনদেন। (provider, trxId) একসাথে ইউনিক — একই TrxID দুবার সংরক্ষণ হয় না। */
@Entity(tableName = "txn", indices = [Index(value = ["provider", "trxId"], unique = true), Index("smsAt")])
data class TxnEntity(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val provider: String,
    val type: String,
    val amount: Double,
    val trxId: String,
    val counterparty: String? = null,
    val fee: Double? = null,
    val balance: Double? = null,
    val sender: String? = null,
    val body: String? = null,
    val smsAt: Long,
    val createdAt: Long = System.currentTimeMillis(),
    val manual: Boolean = false,
    val synced: Boolean = false,
)

/** পড়া যায়নি এমন লেনদেন-SMS (শুধু অনুমোদিত sender থেকে; OTP কখনো এখানে আসে না) */
@Entity(tableName = "failure", indices = [Index(value = ["sender", "smsAt", "bodyHash"], unique = true)])
data class FailureEntity(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val provider: String,
    val sender: String,
    val body: String,
    val bodyHash: Int,
    val smsAt: Long,
    val reason: String,
)

@Dao
interface TxnDao {
    @Insert(onConflict = OnConflictStrategy.IGNORE)
    suspend fun insert(t: TxnEntity): Long

    @Update
    suspend fun update(t: TxnEntity)

    @Delete
    suspend fun delete(t: TxnEntity)

    @Query("DELETE FROM txn")
    suspend fun deleteAll()

    @Query("SELECT * FROM txn WHERE (:q = '' OR trxId LIKE '%' || :q || '%' OR counterparty LIKE '%' || :q || '%' OR CAST(amount AS TEXT) LIKE :q || '%') AND (:provider = '' OR provider = :provider) ORDER BY smsAt DESC LIMIT 300")
    fun observe(q: String, provider: String): Flow<List<TxnEntity>>

    @Query("SELECT * FROM txn WHERE synced = 0 ORDER BY id LIMIT :limit")
    suspend fun unsynced(limit: Int = 100): List<TxnEntity>

    @Query("UPDATE txn SET synced = 1 WHERE id IN (:ids)")
    suspend fun markSynced(ids: List<Long>)

    @Query("SELECT COUNT(*) FROM txn WHERE synced = 0")
    suspend fun pendingCount(): Int

    @Query("SELECT COUNT(*) FROM txn WHERE synced = 0")
    fun pendingFlow(): Flow<Int>

    @Query("SELECT COUNT(*) FROM txn")
    fun countFlow(): Flow<Int>

    @Query("SELECT COUNT(*) FROM txn WHERE provider = :provider AND trxId = :trxId")
    suspend fun exists(provider: String, trxId: String): Int
}

@Dao
interface FailureDao {
    @Insert(onConflict = OnConflictStrategy.IGNORE)
    suspend fun insert(f: FailureEntity): Long

    @Delete
    suspend fun delete(f: FailureEntity)

    @Query("DELETE FROM failure")
    suspend fun deleteAll()

    @Query("SELECT * FROM failure ORDER BY smsAt DESC LIMIT 200")
    fun observe(): Flow<List<FailureEntity>>
}

@Database(entities = [TxnEntity::class, FailureEntity::class], version = 1, exportSchema = false)
abstract class AppDb : RoomDatabase() {
    abstract fun txn(): TxnDao
    abstract fun failure(): FailureDao

    companion object {
        @Volatile private var inst: AppDb? = null
        fun get(ctx: Context): AppDb = inst ?: synchronized(this) {
            inst ?: Room.databaseBuilder(ctx.applicationContext, AppDb::class.java, "mas_sms.db").build().also { inst = it }
        }
    }
}
