package com.muftiabdussabur.crm.ui

import android.annotation.SuppressLint
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.os.PowerManager
import android.provider.Settings
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Card
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Switch
import androidx.compose.material3.Tab
import androidx.compose.material3.TabRow
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.material3.Button
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.muftiabdussabur.crm.Notifier
import com.muftiabdussabur.crm.data.AppDb
import com.muftiabdussabur.crm.data.FailureEntity
import com.muftiabdussabur.crm.data.Prefs
import com.muftiabdussabur.crm.data.TxnEntity
import com.muftiabdussabur.crm.sms.ParseResult
import com.muftiabdussabur.crm.sms.Provider
import com.muftiabdussabur.crm.sms.SmsParser
import com.muftiabdussabur.crm.sms.SmsProcessor
import com.muftiabdussabur.crm.sms.TxnType
import com.muftiabdussabur.crm.sync.SyncWorker
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

private val Brand = Color(0xFF080F3D)
private val Accent = Color(0xFF2867F6)
private val Ok = Color(0xFF15803D)
private val Bad = Color(0xFFB91C1C)
private val fmt = SimpleDateFormat("d MMM yyyy, h:mm a", Locale("bn", "BD"))

/** ফোনের ভেতরের SMS সেটিংস: provider চালু/বন্ধ, সংগৃহীত লেনদেন, ব্যর্থ SMS, হাতে যোগ, মুছে ফেলা */
class SmsSettingsActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        enableEdgeToEdge()
        super.onCreate(savedInstanceState)
        setContent {
            MaterialTheme(colorScheme = lightColorScheme(primary = Accent, secondary = Brand)) {
                Screen(onBack = { finish() })
            }
        }
    }

    @SuppressLint("BatteryLife")
    fun askBattery() {
        val pm = getSystemService(PowerManager::class.java)
        if (pm.isIgnoringBatteryOptimizations(packageName)) {
            Toast.makeText(this, "ব্যাটারি সেটিং ঠিক আছে ✓", Toast.LENGTH_SHORT).show(); return
        }
        try {
            startActivity(Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:$packageName")))
        } catch (_: Exception) {
            startActivity(Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS))
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun Screen(onBack: () -> Unit) {
    val ctx = androidx.compose.ui.platform.LocalContext.current
    val act = ctx as SmsSettingsActivity
    val db = remember { AppDb.get(ctx) }
    val prefs = remember { Prefs(ctx) }
    val scope = rememberCoroutineScope()
    var tab by remember { mutableIntStateOf(0) }
    var editing by remember { mutableStateOf<TxnEntity?>(null) }
    var adding by remember { mutableStateOf<FailureEntity?>(null) }
    var showAdd by remember { mutableStateOf(false) }
    var confirmWipe by remember { mutableStateOf(false) }
    var refresh by remember { mutableIntStateOf(0) }

    fun toast(s: String) = Toast.makeText(ctx, s, Toast.LENGTH_LONG).show()

    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text("SMS লেনদেন সেটিংস") },
                navigationIcon = { TextButton(onClick = onBack) { Text("‹ ফিরে যান", color = Color.White) } },
                colors = TopAppBarDefaults.topAppBarColors(containerColor = Brand, titleContentColor = Color.White),
            )
        }
    ) { pad ->
        LazyColumn(Modifier.fillMaxSize().padding(pad), contentPadding = androidx.compose.foundation.layout.PaddingValues(14.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
            item(key = "status-$refresh") {
                val perm = SmsProcessor.hasPermission(ctx)
                val pf = remember { db.txn().pendingFlow() }
                val cf = remember { db.txn().countFlow() }
                val pending by pf.collectAsState(initial = 0)
                val total by cf.collectAsState(initial = 0)
                Card(Modifier.fillMaxWidth()) {
                    Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        StatusLine("CRM-এ যুক্ত", prefs.paired && !prefs.revoked, if (prefs.revoked) "CRM থেকে বন্ধ করা হয়েছে — আবার যুক্ত করুন" else null)
                        StatusLine("SMS অনুমতি", perm, null)
                        Text("ফোনে মোট ${total}টি লেনদেন · CRM-এ পাঠানো বাকি ${pending}টি", color = Color.DarkGray)
                        Text("শেষ সিঙ্ক: " + (prefs.lastSync.takeIf { it > 0 }?.let { fmt.format(Date(it)) } ?: "—"), color = Color.DarkGray)
                        Row(Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            Button(onClick = { SyncWorker.now(ctx); toast("সিঙ্ক শুরু হয়েছে") }) { Text("⟳ এখনই সিঙ্ক") }
                            OutlinedButton(onClick = {
                                scope.launch {
                                    val n = withContext(Dispatchers.IO) { SmsProcessor.importInbox(ctx, 30) }
                                    toast(when { n < 0 -> "আগে SMS অনুমতি দিন (CRM-এর SMS পাতা থেকে)।"; n == 0 -> "নতুন কোনো পুরনো লেনদেন পাওয়া যায়নি।"; else -> "${n}টি লেনদেন আনা হয়েছে।" })
                                }
                            }) { Text("গত ৩০ দিনের SMS আনুন") }
                            OutlinedButton(onClick = { act.askBattery() }) { Text("ব্যাটারি সেটিং") }
                        }
                    }
                }
            }

            item(key = "providers") {
                Card(Modifier.fillMaxWidth()) {
                    Column(Modifier.padding(14.dp)) {
                        Text("কোন কোন মাধ্যমের SMS ধরা হবে", fontWeight = FontWeight.Bold)
                        Provider.entries.forEach { p ->
                            var on by remember { mutableStateOf(prefs.isEnabled(p)) }
                            Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                                Text(p.label + "  (" + p.senders.first() + ")", Modifier.weight(1f))
                                Switch(checked = on, onCheckedChange = { on = it; prefs.setEnabled(p, it) })
                            }
                        }
                        HorizontalDivider(Modifier.padding(vertical = 6.dp))
                        var nt by remember { mutableStateOf(prefs.notifyNewTxn) }
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Text("নতুন লেনদেনে ফোনে নোটিফিকেশন", Modifier.weight(1f))
                            Switch(checked = nt, onCheckedChange = { nt = it; prefs.notifyNewTxn = it })
                        }
                        var cn by remember { mutableStateOf(prefs.crmNotifications) }
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Text("CRM-এর নোটিফিকেশন (নতুন অর্ডার, পেমেন্ট ইত্যাদি)", Modifier.weight(1f))
                            Switch(checked = cn, onCheckedChange = { cn = it; prefs.crmNotifications = it })
                        }
                        Text("শুধু এই অফিশিয়াল sender-দের SMS পড়া হয়। OTP, পিন বা অন্য কোনো SMS কখনো সংরক্ষণ বা পাঠানো হয় না।", fontSize = 12.sp, color = Color.Gray)
                    }
                }
            }

            item(key = "tabs") {
                TabRow(selectedTabIndex = tab) {
                    Tab(selected = tab == 0, onClick = { tab = 0 }, text = { Text("লেনদেন") })
                    Tab(selected = tab == 1, onClick = { tab = 1 }, text = { Text("পড়া যায়নি") })
                }
            }

            if (tab == 0) {
                item(key = "txn-list") {
                    var q by remember { mutableStateOf("") }
                    var prov by remember { mutableStateOf("") }
                    val flow = remember(q, prov) { db.txn().observe(q.trim(), prov) }
                    val list by flow.collectAsState(initial = emptyList())
                    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        OutlinedTextField(value = q, onValueChange = { q = it }, label = { Text("TrxID, টাকা বা নম্বর খুঁজুন") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                        Row(Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                            FilterChip(selected = prov == "", onClick = { prov = "" }, label = { Text("সব") })
                            Provider.entries.forEach { p -> FilterChip(selected = prov == p.code, onClick = { prov = p.code }, label = { Text(p.label) }) }
                        }
                        Button(onClick = { showAdd = true }, modifier = Modifier.fillMaxWidth()) { Text("+ হাতে লেনদেন যোগ করুন") }
                        if (list.isEmpty()) Text("কোনো লেনদেন নেই।", color = Color.Gray, modifier = Modifier.padding(8.dp))
                        list.forEach { t -> TxnRow(t) { editing = t } }
                    }
                }
            } else {
                item(key = "fail-list") {
                    val flow = remember { db.failure().observe() }
                    val list by flow.collectAsState(initial = emptyList())
                    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        Text("ফরম্যাট বদলে যাওয়ায় যেসব লেনদেন-SMS পড়া যায়নি। চাপ দিয়ে হাতে যোগ করুন।", fontSize = 13.sp, color = Color.Gray)
                        if (list.isEmpty()) Text("সব ঠিক আছে — কোনো ব্যর্থ SMS নেই ✓", color = Ok, modifier = Modifier.padding(8.dp))
                        list.forEach { f ->
                            Card(Modifier.fillMaxWidth().clickable { adding = f }) {
                                Column(Modifier.padding(12.dp)) {
                                    Text("${Provider.of(f.provider)?.label ?: f.provider} · ${f.reason}", fontWeight = FontWeight.Bold, color = Bad)
                                    Text(f.body, fontSize = 13.sp)
                                    Text(fmt.format(Date(f.smsAt)), fontSize = 12.sp, color = Color.Gray)
                                    Row {
                                        TextButton(onClick = {
                                            scope.launch {
                                                val r = SmsParser.parse(Provider.of(f.provider) ?: Provider.BKASH, f.body)
                                                if (r is ParseResult.Success) {
                                                    withContext(Dispatchers.IO) { SmsProcessor.handle(ctx, f.sender, f.body, f.smsAt, notify = false); db.failure().delete(f) }
                                                    SyncWorker.now(ctx); toast("পড়া গেছে, যোগ হয়েছে ✓")
                                                } else toast("এখনো পড়া যাচ্ছে না — হাতে যোগ করুন।")
                                            }
                                        }) { Text("আবার চেষ্টা") }
                                        TextButton(onClick = { adding = f }) { Text("হাতে যোগ") }
                                        TextButton(onClick = { scope.launch(Dispatchers.IO) { db.failure().delete(f) } }) { Text("মুছুন", color = Bad) }
                                    }
                                }
                            }
                        }
                    }
                }
            }

            item(key = "danger") {
                Card(Modifier.fillMaxWidth()) {
                    Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        Text("গোপনীয়তা", fontWeight = FontWeight.Bold)
                        OutlinedButton(onClick = { confirmWipe = true }, modifier = Modifier.fillMaxWidth()) { Text("ফোনে জমা সব SMS তথ্য মুছুন", color = Bad) }
                        if (prefs.paired) OutlinedButton(onClick = { prefs.unpair(); refresh++; toast("ফোন CRM থেকে বিচ্ছিন্ন হয়েছে।") }, modifier = Modifier.fillMaxWidth()) { Text("এই ফোন CRM থেকে বিচ্ছিন্ন করুন") }
                        Text("CRM-এ জমা হওয়া তথ্য মুছতে CRM → SMS লেনদেন পাতা ব্যবহার করুন।", fontSize = 12.sp, color = Color.Gray)
                    }
                }
            }
        }
    }

    if (confirmWipe) {
        AlertDialog(
            onDismissRequest = { confirmWipe = false },
            title = { Text("সব মুছে ফেলবেন?") },
            text = { Text("ফোনে জমা সব লেনদেন ও ব্যর্থ SMS-এর তালিকা মুছে যাবে। CRM-এ যা পাঠানো হয়েছে তা থাকবে।") },
            confirmButton = { TextButton(onClick = { confirmWipe = false; scope.launch(Dispatchers.IO) { db.txn().deleteAll(); db.failure().deleteAll(); prefs.lastScan = System.currentTimeMillis() } }) { Text("মুছুন", color = Bad) } },
            dismissButton = { TextButton(onClick = { confirmWipe = false }) { Text("না") } },
        )
    }

    if (showAdd || adding != null || editing != null) {
        TxnForm(
            initial = editing,
            hint = adding?.body,
            hintProvider = adding?.provider,
            onDismiss = { showAdd = false; adding = null; editing = null },
            onDelete = editing?.let { e -> { scope.launch(Dispatchers.IO) { db.txn().delete(e) }; editing = null } },
            onSave = { t ->
                val fail = adding
                val edit = editing
                scope.launch {
                    val ok = withContext(Dispatchers.IO) {
                        if (edit != null) { db.txn().update(t); true }
                        else {
                            val id = db.txn().insert(t)
                            if (id > 0 && fail != null) db.failure().delete(fail)
                            id > 0
                        }
                    }
                    if (ok) { SyncWorker.now(ctx); toast("সংরক্ষণ হয়েছে ✓"); showAdd = false; adding = null; editing = null }
                    else toast("এই TrxID আগেই আছে — একই লেনদেন দুবার যোগ হয় না।")
                }
            },
        )
    }
}

@Composable
private fun StatusLine(label: String, ok: Boolean, note: String?) {
    Row(verticalAlignment = Alignment.CenterVertically) {
        Text(label, Modifier.weight(1f))
        Text(if (ok) "✓ হ্যাঁ" else "✗ না", color = if (ok) Ok else Bad, fontWeight = FontWeight.Bold)
    }
    if (note != null) Text(note, fontSize = 12.sp, color = Bad)
}

@Composable
private fun TxnRow(t: TxnEntity, onClick: () -> Unit) {
    val type = TxnType.of(t.type)
    Card(Modifier.fillMaxWidth().clickable(onClick = onClick)) {
        Column(Modifier.padding(12.dp)) {
            Row {
                Text((if (type.incoming) "+" else "−") + Notifier.money(t.amount), fontWeight = FontWeight.Bold, color = if (type.incoming) Ok else Color.Black)
                Spacer(Modifier.width(8.dp))
                Text("${Provider.of(t.provider)?.label ?: t.provider} · ${type.label}", Modifier.weight(1f))
                Text(if (t.synced) "✓ CRM-এ" else "পাঠানো বাকি", fontSize = 12.sp, color = if (t.synced) Ok else Color(0xFFB45309))
            }
            Text("TrxID ${t.trxId}" + (t.counterparty?.let { " · $it" } ?: "") + (if (t.manual) " · হাতে যোগ" else ""), fontSize = 13.sp)
            Text(fmt.format(Date(t.smsAt)), fontSize = 12.sp, color = Color.Gray)
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun TxnForm(
    initial: TxnEntity?,
    hint: String?,
    hintProvider: String?,
    onDismiss: () -> Unit,
    onDelete: (() -> Unit)?,
    onSave: (TxnEntity) -> Unit,
) {
    val locked = initial?.synced == true
    var prov by remember { mutableStateOf(initial?.provider ?: hintProvider ?: Provider.BKASH.code) }
    var type by remember { mutableStateOf(initial?.type ?: TxnType.RECEIVED.code) }
    var amount by remember { mutableStateOf(initial?.amount?.let { if (it % 1.0 == 0.0) it.toLong().toString() else it.toString() } ?: "") }
    var trx by remember { mutableStateOf(initial?.trxId ?: "") }
    var party by remember { mutableStateOf(initial?.counterparty ?: "") }
    var err by remember { mutableStateOf<String?>(null) }

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(if (initial == null) "হাতে লেনদেন যোগ" else "লেনদেন") },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                if (hint != null) Text(hint, fontSize = 12.sp, color = Color.DarkGray)
                if (locked) Text("এটি CRM-এ পাঠানো হয়ে গেছে, তাই এখানে বদলানো যাবে না। দরকার হলে CRM-এর SMS পাতা থেকে মুছুন।", fontSize = 12.sp, color = Color(0xFFB45309))
                Row(Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    Provider.entries.forEach { p -> FilterChip(enabled = !locked, selected = prov == p.code, onClick = { prov = p.code }, label = { Text(p.label) }) }
                }
                Row(Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    TxnType.entries.forEach { t -> FilterChip(enabled = !locked, selected = type == t.code, onClick = { type = t.code }, label = { Text(t.label) }) }
                }
                OutlinedTextField(amount, { amount = it }, enabled = !locked, label = { Text("টাকা") }, singleLine = true, keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal))
                OutlinedTextField(trx, { trx = it.uppercase() }, enabled = !locked, label = { Text("TrxID") }, singleLine = true)
                OutlinedTextField(party, { party = it }, enabled = !locked, label = { Text("নম্বর (ঐচ্ছিক)") }, singleLine = true, keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Phone))
                if (err != null) Text(err!!, color = Bad)
            }
        },
        confirmButton = {
            if (!locked) TextButton(onClick = {
                val a = amount.replace(",", "").toDoubleOrNull()
                val id = trx.filter { it.isLetterOrDigit() }.uppercase()
                when {
                    a == null || a <= 0 -> err = "সঠিক টাকার পরিমাণ লিখুন।"
                    id.length < 4 -> err = "সঠিক TrxID লিখুন।"
                    else -> onSave(
                        (initial ?: TxnEntity(provider = prov, type = type, amount = a, trxId = id, smsAt = System.currentTimeMillis(), manual = true, body = hint))
                            .copy(provider = prov, type = type, amount = a, trxId = id, counterparty = party.trim().ifEmpty { null }, synced = false)
                    )
                }
            }) { Text("সংরক্ষণ") }
        },
        dismissButton = {
            Row {
                if (onDelete != null) TextButton(onClick = onDelete) { Text("মুছুন", color = Bad) }
                TextButton(onClick = onDismiss) { Text("বন্ধ") }
            }
        },
    )
}
