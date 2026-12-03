package com.muftiabdussabur.crm

import android.Manifest
import android.annotation.SuppressLint
import android.app.AlertDialog
import android.app.DownloadManager
import android.content.ActivityNotFoundException
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Environment
import android.print.PrintAttributes
import android.print.PrintManager
import android.provider.Settings
import android.webkit.CookieManager
import android.webkit.JavascriptInterface
import android.webkit.URLUtil
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.activity.OnBackPressedCallback
import androidx.activity.SystemBarStyle
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.systemBarsPadding
import androidx.compose.material3.Button
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.core.content.ContextCompat
import androidx.credentials.CredentialManager
import androidx.credentials.CustomCredential
import androidx.credentials.GetCredentialRequest
import androidx.credentials.exceptions.GetCredentialCancellationException
import androidx.lifecycle.lifecycleScope
import com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential
import com.muftiabdussabur.crm.data.AppDb
import com.muftiabdussabur.crm.data.Prefs
import com.muftiabdussabur.crm.sms.SmsProcessor
import com.muftiabdussabur.crm.sync.SyncWorker
import com.muftiabdussabur.crm.ui.SmsSettingsActivity
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.runBlocking
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

class MainActivity : ComponentActivity() {

    companion object {
        const val EXTRA_PATH = "path"
        val HOSTS = setOf("crm.muftiabdussabur.com", "muftiabdussabur-crm.vercel.app")
    }

    private lateinit var web: WebView
    private lateinit var prefs: Prefs
    @Volatile private var currentHost: String? = null

    private var loadProgress by mutableIntStateOf(0)
    private var offline by mutableStateOf(false)

    private var fileCallback: ValueCallback<Array<Uri>>? = null
    private val pickFile = registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { r ->
        fileCallback?.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(r.resultCode, r.data))
        fileCallback = null
    }

    private val askPerms = registerForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) { res ->
        if (SmsProcessor.hasPermission(this)) {
            lifecycleScope.launch {
                val n = withContext(Dispatchers.IO) { SmsProcessor.importInbox(this@MainActivity, 30) }
                toast(if (n > 0) "অনুমতি দেওয়া হয়েছে। গত ৩০ দিনের ${n}টি লেনদেন আনা হয়েছে।" else "অনুমতি দেওয়া হয়েছে। এখন থেকে নতুন লেনদেন নিজে থেকেই আসবে।")
            }
        } else if (res[Manifest.permission.RECEIVE_SMS] == false && !shouldShowRequestPermissionRationale(Manifest.permission.RECEIVE_SMS)) {
            AlertDialog.Builder(this)
                .setTitle("অনুমতি সেটিংস থেকে দিন")
                .setMessage("SMS অনুমতি বন্ধ করা আছে। Settings → Permissions → SMS → Allow চালু করুন।\n\nকিছু ফোনে আগে App info-র ওপরের ⋮ মেনু থেকে “Allow restricted settings” চালু করতে হয়।")
                .setPositiveButton("সেটিংস খুলুন") { _, _ -> openAppSettings() }
                .setNegativeButton("পরে", null).show()
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        enableEdgeToEdge(
            statusBarStyle = SystemBarStyle.dark(android.graphics.Color.TRANSPARENT),
            navigationBarStyle = SystemBarStyle.dark(android.graphics.Color.TRANSPARENT),
        )
        super.onCreate(savedInstanceState)
        prefs = Prefs(this)

        web = WebView(this).apply {
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.databaseEnabled = true
            settings.mediaPlaybackRequiresUserGesture = false
            settings.cacheMode = WebSettings.LOAD_DEFAULT
            settings.mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
            settings.setSupportMultipleWindows(false)
            settings.userAgentString = settings.userAgentString + " MASCRMApp/" + BuildConfig.VERSION_NAME
            setBackgroundColor(android.graphics.Color.WHITE)
            CookieManager.getInstance().setAcceptCookie(true)
            CookieManager.getInstance().setAcceptThirdPartyCookies(this, true)
            addJavascriptInterface(Bridge(), "MasAndroid")
            webViewClient = Client()
            webChromeClient = Chrome()
            setDownloadListener { url, ua, cd, mime, _ -> download(url, ua, cd, mime) }
        }

        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                if (web.canGoBack()) web.goBack() else finish()
            }
        })

        setContent {
            MaterialTheme {
                Box(Modifier.fillMaxSize().background(Color(0xFF080F3D)).systemBarsPadding().imePadding()) {
                    AndroidView(factory = { web }, modifier = Modifier.fillMaxSize())
                    if (loadProgress in 1..99) LinearProgressIndicator(progress = { loadProgress / 100f }, modifier = Modifier.fillMaxWidth(), color = Color(0xFF2867F6))
                    if (offline) Offline { offline = false; web.reload() }
                }
            }
        }

        val start = intent?.getStringExtra(EXTRA_PATH)
        if (savedInstanceState != null) web.restoreState(savedInstanceState)
        if (savedInstanceState == null || web.url == null) web.loadUrl(BuildConfig.CRM_URL + (start ?: "/"))
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        intent.getStringExtra(EXTRA_PATH)?.let { web.loadUrl(BuildConfig.CRM_URL + it) }
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        web.saveState(outState)
    }

    override fun onResume() {
        super.onResume()
        web.onResume()
        if (prefs.paired) SyncWorker.now(this)
    }

    override fun onPause() {
        super.onPause()
        web.onPause()
        CookieManager.getInstance().flush()
    }

    // ---------------- WebView ----------------

    private inner class Client : WebViewClient() {
        override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
            val uri = request.url
            val scheme = uri.scheme ?: return true
            if ((scheme == "https" || scheme == "http") && uri.host in HOSTS) return false
            openExternal(uri.toString())
            return true
        }

        override fun onPageStarted(view: WebView, url: String, favicon: Bitmap?) {
            currentHost = Uri.parse(url).host
        }

        override fun doUpdateVisitedHistory(view: WebView, url: String, isReload: Boolean) {
            currentHost = Uri.parse(url).host
        }

        override fun onPageFinished(view: WebView, url: String) {
            currentHost = Uri.parse(url).host
            // ওয়েবের window.print() অ্যাপে কাজ করে না — Android-এর প্রিন্ট/PDF দিয়ে বদলে দেওয়া
            view.evaluateJavascript("window.print=function(){try{MasAndroid.print()}catch(e){}};", null)
            CookieManager.getInstance().flush()
        }

        override fun onReceivedError(view: WebView, request: WebResourceRequest, error: WebResourceError) {
            if (request.isForMainFrame) offline = true
        }
    }

    private inner class Chrome : WebChromeClient() {
        override fun onProgressChanged(view: WebView, newProgress: Int) { loadProgress = newProgress }

        override fun onShowFileChooser(view: WebView, callback: ValueCallback<Array<Uri>>, params: FileChooserParams): Boolean {
            fileCallback?.onReceiveValue(null)
            fileCallback = callback
            return try {
                pickFile.launch(params.createIntent()); true
            } catch (e: ActivityNotFoundException) {
                fileCallback = null; false
            }
        }
    }

    private fun openExternal(url: String) {
        try {
            val i = if (url.startsWith("intent:")) Intent.parseUri(url, Intent.URI_INTENT_SCHEME) else Intent(Intent.ACTION_VIEW, Uri.parse(url))
            startActivity(i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
        } catch (e: Exception) {
            if (url.startsWith("intent:")) {
                val fb = try { Intent.parseUri(url, Intent.URI_INTENT_SCHEME).getStringExtra("browser_fallback_url") } catch (_: Exception) { null }
                if (fb != null) openExternal(fb) else toast("লিংকটি খোলার মতো অ্যাপ পাওয়া যায়নি।")
            } else toast("লিংকটি খোলার মতো অ্যাপ পাওয়া যায়নি।")
        }
    }

    private fun download(url: String, ua: String, cd: String?, mime: String?) {
        val uri = Uri.parse(url)
        if (uri.scheme != "https" || uri.host !in HOSTS) { openExternal(url); return }
        val name = URLUtil.guessFileName(url, cd, mime)
        try {
            val req = DownloadManager.Request(uri)
                .addRequestHeader("Cookie", CookieManager.getInstance().getCookie(url) ?: "")
                .addRequestHeader("User-Agent", ua)
                .setMimeType(mime)
                .setTitle(name)
                .setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED)
            try {
                req.setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, name)
            } catch (_: Exception) {
                req.setDestinationInExternalFilesDir(this, Environment.DIRECTORY_DOWNLOADS, name)
            }
            getSystemService(DownloadManager::class.java).enqueue(req)
            toast("ডাউনলোড শুরু হয়েছে: $name")
        } catch (e: Exception) {
            toast("ডাউনলোড করা যায়নি।")
        }
    }

    private fun printPage() {
        val name = "MAS-CRM-" + SimpleDateFormat("yyyyMMdd-HHmm", Locale.US).format(Date())
        val pm = getSystemService(PrintManager::class.java)
        pm.print(name, web.createPrintDocumentAdapter(name), PrintAttributes.Builder().build())
    }

    // ---------------- অনুমতি ----------------

    fun requestSmsPermission() {
        AlertDialog.Builder(this)
            .setTitle("SMS পড়ার অনুমতি কেন লাগবে")
            .setMessage(
                "এই অ্যাপ শুধু বিকাশ, নগদ, রকেট ও উপায়-এর লেনদেনের SMS থেকে টাকার পরিমাণ, TrxID, নম্বর আর সময় নিয়ে আপনার CRM-এ জমা করে।\n\n" +
                    "• অন্য কারো SMS পড়া বা সংরক্ষণ হয় না।\n• OTP, পিন বা ভেরিফিকেশন কোডের SMS কখনো সংরক্ষণ বা পাঠানো হয় না।\n" +
                    "• তথ্য যায় শুধু আপনার নিজের CRM-এ, অন্য কোথাও না।\n• যেকোনো সময় সেটিংস থেকে বন্ধ বা সব তথ্য মুছে ফেলা যায়।"
            )
            .setPositiveButton("অনুমতি দিন") { _, _ ->
                val list = mutableListOf(Manifest.permission.RECEIVE_SMS, Manifest.permission.READ_SMS)
                if (Build.VERSION.SDK_INT >= 33) list += Manifest.permission.POST_NOTIFICATIONS
                askPerms.launch(list.toTypedArray())
            }
            .setNegativeButton("এখন না", null).show()
    }

    private fun openAppSettings() {
        startActivity(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", packageName, null)))
    }

    // ---------------- Google লগইন (ফোনের নিজস্ব) ----------------

    private fun googleResult(token: String?, err: String?) {
        val t = token?.let { JSONObject.quote(it) } ?: "null"
        val e = err?.let { JSONObject.quote(it) } ?: "null"
        web.evaluateJavascript("window.__masGoogle&&window.__masGoogle($t,$e)", null)
    }

    private fun googleSignIn(nonce: String, clientId: String) {
        lifecycleScope.launch {
            try {
                val opt = GetSignInWithGoogleOption.Builder(clientId).setNonce(nonce).build()
                val req = GetCredentialRequest.Builder().addCredentialOption(opt).build()
                val res = CredentialManager.create(this@MainActivity).getCredential(this@MainActivity, req)
                val c = res.credential
                if (c is CustomCredential && c.type == GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL) {
                    googleResult(GoogleIdTokenCredential.createFrom(c.data).idToken, null)
                } else googleResult(null, "type")
            } catch (e: GetCredentialCancellationException) {
                googleResult(null, "cancelled")
            } catch (e: Exception) {
                googleResult(null, "error")
            }
        }
    }

    private fun toast(s: String) = runOnUiThread { Toast.makeText(this, s, Toast.LENGTH_LONG).show() }

    // ---------------- ওয়েবপাতা থেকে ডাকা যায় (window.MasAndroid) ----------------

    inner class Bridge {
        private fun trusted() = currentHost in HOSTS

        @JavascriptInterface
        fun status(): String {
            val perm = SmsProcessor.hasPermission(this@MainActivity)
            val pending = runBlocking(Dispatchers.IO) { AppDb.get(this@MainActivity).txn().pendingCount() }
            val last = prefs.lastSync.takeIf { it > 0 }?.let { SimpleDateFormat("d MMM, h:mm a", Locale("bn", "BD")).format(Date(it)) }
            return JSONObject()
                .put("paired", prefs.paired && !prefs.revoked)
                .put("revoked", prefs.revoked)
                .put("permission", perm)
                .put("pending", pending)
                .put("lastSync", last ?: JSONObject.NULL)
                .put("device", (Build.MANUFACTURER + " " + Build.MODEL).trim())
                .put("version", BuildConfig.VERSION_NAME)
                .toString()
        }

        @JavascriptInterface
        fun pair(key: String) {
            if (!trusted() || !key.startsWith("mas_sms_") || key.length > 100) return
            prefs.deviceKey = key
            prefs.revoked = false
            prefs.lastInboxId = 0
            SyncWorker.now(this@MainActivity)
            runOnUiThread { if (!SmsProcessor.hasPermission(this@MainActivity)) requestSmsPermission() }
        }

        @JavascriptInterface
        fun requestSmsPermission() { if (trusted()) runOnUiThread { this@MainActivity.requestSmsPermission() } }

        @JavascriptInterface
        fun syncNow() { if (trusted()) SyncWorker.now(this@MainActivity) }

        @JavascriptInterface
        fun openSmsSettings() {
            if (trusted()) runOnUiThread { startActivity(Intent(this@MainActivity, SmsSettingsActivity::class.java)) }
        }

        @JavascriptInterface
        fun googleSignIn(nonce: String, clientId: String) {
            if (trusted()) runOnUiThread { this@MainActivity.googleSignIn(nonce, clientId) }
        }

        @JavascriptInterface
        fun print() { if (trusted()) runOnUiThread { printPage() } }
    }
}

@androidx.compose.runtime.Composable
private fun Offline(retry: () -> Unit) {
    Column(
        Modifier.fillMaxSize().background(Color.White).padding(32.dp),
        verticalArrangement = Arrangement.Center,
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Text("ইন্টারনেট সংযোগ নেই", style = MaterialTheme.typography.titleLarge, color = Color(0xFF080F3D))
        Spacer(Modifier.height(8.dp))
        Text(
            "CRM খুলতে ইন্টারনেট লাগবে। তবে নতুন বিকাশ/নগদ SMS ফোনেই জমা থাকবে, ইন্টারনেট এলে নিজে থেকে CRM-এ চলে যাবে।",
            textAlign = TextAlign.Center, color = Color(0xFF475569),
        )
        Spacer(Modifier.height(20.dp))
        Button(onClick = retry) { Text("আবার চেষ্টা করুন") }
    }
}
