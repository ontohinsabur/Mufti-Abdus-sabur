package com.muftiabdussabur.crm.sms

// ---------------------------------------------------------------
// SMS পার্সার — কোনো Android ক্লাস ব্যবহার করে না, তাই JVM টেস্টে চলে।
// নতুন provider যোগ করতে: Provider enum-এ একটি লাইন (যেমন TALLYPAY) + দরকার হলে নিজস্ব typeRules।
// ---------------------------------------------------------------

enum class TxnType(val code: String, val label: String) {
    RECEIVED("received", "টাকা এসেছে"),
    CASHIN("cashin", "ক্যাশ ইন"),
    SENT("sent", "সেন্ড মানি"),
    PAYMENT("payment", "পেমেন্ট"),
    CASHOUT("cashout", "ক্যাশ আউট"),
    OTHER("other", "অন্যান্য");

    val incoming get() = this == RECEIVED || this == CASHIN

    companion object {
        fun of(code: String?) = entries.firstOrNull { it.code == code } ?: OTHER
    }
}

data class ParsedTxn(
    val provider: Provider,
    val type: TxnType,
    val amount: Double,
    val trxId: String,
    val counterparty: String?,
    val fee: Double?,
    val balance: Double?,
)

sealed class ParseResult {
    data class Success(val txn: ParsedTxn) : ParseResult()
    /** লেনদেন নয় (OTP, অফার, প্রচার) — কিছুই সংরক্ষণ হবে না */
    data class Ignored(val reason: String) : ParseResult()
    /** লেনদেনের মতো দেখাচ্ছে কিন্তু পড়া যায়নি — লগে দেখাবে, হাতে যোগ করা যাবে */
    data class Failed(val reason: String) : ParseResult()
}

private val DEFAULT_RULES: List<Pair<Regex, TxnType>> = listOf(
    Regex("(?i)(cash[\\s-]*out|ক্যাশ\\s*আউট)") to TxnType.CASHOUT,
    Regex("(?i)(cash[\\s-]*in|ক্যাশ\\s*ইন)") to TxnType.CASHIN,
    Regex("(?i)(\\b(received|receive)\\b|পেয়েছেন|পেয়েছেন|গ্রহণ\\s*করেছেন|জমা\\s*হয়েছে|জমা\\s*হয়েছে)") to TxnType.RECEIVED,
    Regex("(?i)(send\\s*money|money\\s*sent|\\bsent\\b|transfer|পাঠিয়েছেন|পাঠিয়েছেন|সেন্ড\\s*মানি)") to TxnType.SENT,
    Regex("(?i)(payment|\\bpaid\\b|bill\\s*pay|recharge|purchase|পেমেন্ট|পরিশোধ|রিচার্জ)") to TxnType.PAYMENT,
)

enum class Provider(
    val code: String,
    val label: String,
    /** অনুমোদিত sender ID (ছোট হাতের, শুধু অক্ষর/সংখ্যা) — অন্য কেউ এই নামে SMS পাঠাতে পারে না */
    val senders: Set<String>,
    val typeRules: List<Pair<Regex, TxnType>> = DEFAULT_RULES,
) {
    BKASH("bkash", "বিকাশ", setOf("bkash")),
    NAGAD("nagad", "নগদ", setOf("nagad")),
    ROCKET("rocket", "রকেট", setOf("16216", "rocket")),
    UPAY("upay", "উপায়", setOf("upay")),
    TALLYPAY("tallypay", "টালি পে", setOf("tallypay", "tally"));

    companion object {
        fun normSender(s: String?) = (s ?: "").lowercase().filter { it.isLetterOrDigit() }
        fun bySender(sender: String?): Provider? {
            val n = normSender(sender)
            return entries.firstOrNull { n in it.senders }
        }
        fun of(code: String?) = entries.firstOrNull { it.code == code }
    }
}

object SmsParser {
    private const val NUM = "([0-9][0-9,]*(?:\\.[0-9]+)?)"
    private const val CUR = "(?:tk\\.?|bdt|৳)"

    private val TRX = Regex("(?i)(?:\\b(?:trx\\s*id|txn\\s*id|tx\\s*id|tran\\s*id|transaction\\s*(?:id|no|number|ref)|trxid|txnid)|ট্রানজেকশন\\s*আইডি|লেনদেন\\s*আইডি)\\s*(?:no\\.?)?\\s*[:.#-]?\\s*([A-Z0-9]{6,20})\\b")
    private val AMOUNT_LABELED = Regex("(?i)\\bamount\\s*:?\\s*$CUR?\\s*$NUM")
    private val AMOUNT_ANY = Regex("(?i)$CUR\\s*$NUM")
    /** বাংলা ধাঁচ: "৫০০ টাকা" — পরিমাণ আগে, মুদ্রা পরে */
    private val AMOUNT_AFTER = Regex("(?i)$NUM\\s*(?:টাকা|tk\\b|bdt\\b)")
    private val FEE = Regex("(?i)\\b(?:fee|charge)\\s*:?\\s*$CUR?\\s*$NUM")
    private val BALANCE = Regex("(?i)\\bbalance\\s*(?:is)?\\s*:?\\s*$CUR?\\s*$NUM")
    private val PARTY_LABELED = Regex("(?i)\\b(?:from|to|sender|receiver|uddokta|agent|a/c|account|merchant|number)\\s*(?:no\\.?)?\\s*:?\\s*(?:a/c\\s*:?\\s*)?(?:\\+?88)?(01[0-9]{9,10})\\b")
    private val PARTY_ANY = Regex("(?:\\+?88)?(01[3-9][0-9]{8,9})\\b")
    private val SENSITIVE = Regex("(?i)(\\botp\\b|one[\\s-]*time|verification|verify|\\bcode\\b|\\bpin\\b|password|ওটিপি|কোড|পিন)")
    private val LOOKS_TXN = Regex("(?i)(received|sent|cash[\\s-]*(in|out)|payment|successful|transfer|balance|ব্যালেন্স|সফল|পেয়েছেন|পেয়েছেন)")

    private fun num(s: String?) = s?.replace(",", "")?.toDoubleOrNull()

    /** বাংলা অঙ্ক (০-৯) ইংরেজিতে — বাংলা SMS-ও যেন পড়া যায় */
    private fun asciiDigits(s: String) = buildString(s.length) {
        s.forEach { c -> append(if (c in '০'..'৯') '0' + (c - '০') else c) }
    }

    fun parse(provider: Provider, rawBody: String): ParseResult {
        val text = asciiDigits(rawBody).replace(Regex("\\s+"), " ").trim()
        if (text.isEmpty()) return ParseResult.Ignored("ফাঁকা SMS")

        val trx = TRX.find(text)?.groupValues?.get(1)?.uppercase()
        if (trx == null) {
            if (SENSITIVE.containsMatchIn(text)) return ParseResult.Ignored("OTP/নিরাপত্তা SMS")
            val hasAmount = AMOUNT_ANY.containsMatchIn(text) || AMOUNT_AFTER.containsMatchIn(text)
            return if (hasAmount && LOOKS_TXN.containsMatchIn(text) && !Regex("(?i)(offer|অফার|cashback|ক্যাশব্যাক|\\bwin\\b|জিতুন|campaign)").containsMatchIn(text))
                ParseResult.Failed("TrxID পাওয়া যায়নি")
            else ParseResult.Ignored("লেনদেনের SMS নয়")
        }

        // TrxID-এর অংশ থেকে টাকা না ধরার জন্য TrxID-এর আগের অংশকে অগ্রাধিকার
        val amount = num(AMOUNT_LABELED.find(text)?.groupValues?.get(1))
            ?: num(AMOUNT_ANY.find(text)?.groupValues?.get(1))
            ?: num(AMOUNT_AFTER.find(text)?.groupValues?.get(1))
            ?: return ParseResult.Failed("টাকার পরিমাণ পাওয়া যায়নি")
        if (amount <= 0.0 || amount > 10_000_000) return ParseResult.Failed("টাকার পরিমাণ ঠিক নেই")

        val type = provider.typeRules.firstOrNull { it.first.containsMatchIn(text) }?.second ?: TxnType.OTHER
        val party = PARTY_LABELED.find(text)?.groupValues?.get(1) ?: PARTY_ANY.find(text)?.groupValues?.get(1)
        val fee = num(FEE.find(text)?.groupValues?.get(1))
        val balance = num(BALANCE.find(text)?.groupValues?.get(1))

        return ParseResult.Success(ParsedTxn(provider, type, amount, trx, party, fee, balance))
    }
}
