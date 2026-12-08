package com.muftiabdussabur.crm.sms

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class SmsParserTest {
    private fun ok(p: Provider, body: String): ParsedTxn {
        val r = SmsParser.parse(p, body)
        assertTrue("expected success, got $r for: $body", r is ParseResult.Success)
        return (r as ParseResult.Success).txn
    }

    @Test fun bkashReceived() {
        val t = ok(Provider.BKASH, "You have received Tk 1,500.00 from 01712345678. Fee Tk 0.00. Balance Tk 2,345.67. TrxID ABC123XYZ at 03/12/2026 10:15")
        assertEquals(TxnType.RECEIVED, t.type); assertEquals(1500.0, t.amount, 0.001)
        assertEquals("ABC123XYZ", t.trxId); assertEquals("01712345678", t.counterparty)
        assertEquals(0.0, t.fee!!, 0.001); assertEquals(2345.67, t.balance!!, 0.001)
    }

    @Test fun bkashShortExample() {
        val t = ok(Provider.BKASH, "You have received Tk 1,500.00 from 01XXXXXXXXX. TrxID ABC123XYZ.")
        assertEquals(TxnType.RECEIVED, t.type); assertEquals(1500.0, t.amount, 0.001); assertEquals("ABC123XYZ", t.trxId)
    }

    @Test fun bkashSendMoney() {
        val t = ok(Provider.BKASH, "Send Money Tk 500.00 to 01812345678 successful. Ref rent. Fee Tk 5.00. Balance Tk 1,840.67. TrxID BL45KQ9T2M at 03/12/2026 11:02")
        assertEquals(TxnType.SENT, t.type); assertEquals(500.0, t.amount, 0.001); assertEquals(5.0, t.fee!!, 0.001)
    }

    @Test fun bkashCashOut() {
        val t = ok(Provider.BKASH, "Cash Out Tk 1,000.00 to 01912345678 successful. Fee Tk 18.50. Balance Tk 822.17. TrxID BL46ZZ1A9Q at 03/12/2026 12:30")
        assertEquals(TxnType.CASHOUT, t.type); assertEquals(1000.0, t.amount, 0.001)
    }

    @Test fun bkashCashIn() {
        assertEquals(TxnType.CASHIN, ok(Provider.BKASH, "Cash In Tk 2,000.00 from 01612345678 successful. Fee Tk 0.00. Balance Tk 2,822.17. TrxID BL47AB2C3D at 03/12/2026 13:00").type)
    }

    @Test fun bkashPayment() {
        val t = ok(Provider.BKASH, "Payment Tk 300.00 to Daraz Bangladesh (01700000001) successful. Fee Tk 0.00. Balance Tk 2,522.17. TrxID BL48CD4E5F at 03/12/2026 14:00")
        assertEquals(TxnType.PAYMENT, t.type); assertEquals(300.0, t.amount, 0.001)
    }

    @Test fun bkashMerchantReceivedPayment() {
        assertEquals(TxnType.RECEIVED, ok(Provider.BKASH, "You have received payment Tk 750.00 from 01512345678. Ref 12. Fee Tk 0.00. Balance Tk 9,000.00. TrxID BL49GH6I7J at 03/12/2026").type)
    }

    @Test fun nagadReceived() {
        val t = ok(Provider.NAGAD, "Money Received.\nAmount: Tk 500.00\nSender: 01711111111\nRef: N/A\nTxnID: 7ABCDEFG\nBalance: Tk 1,234.56\n03/12/2026 10:15")
        assertEquals(TxnType.RECEIVED, t.type); assertEquals(500.0, t.amount, 0.001)
        assertEquals("7ABCDEFG", t.trxId); assertEquals("01711111111", t.counterparty); assertEquals(1234.56, t.balance!!, 0.001)
    }

    @Test fun nagadCashOut() {
        val t = ok(Provider.NAGAD, "Cash Out Successful.\nAmount: Tk 1,000.00\nUddokta: 01722222222\nCharge: Tk 14.95\nTxnID: 7HIJKLMN\nBalance: Tk 219.61\n03/12/2026 16:20")
        assertEquals(TxnType.CASHOUT, t.type); assertEquals(14.95, t.fee!!, 0.001); assertEquals("01722222222", t.counterparty)
    }

    @Test fun nagadCashInReceived() {
        assertEquals(TxnType.CASHIN, ok(Provider.NAGAD, "Cash In Received.\nAmount: Tk 3,000.00\nUddokta: 01733333333\nTxnID: 7OPQRSTU\nBalance: Tk 3,219.61").type)
    }

    @Test fun rocketReceived() {
        val t = ok(Provider.ROCKET, "Tk500.00 received from A/C:017123456789 Fee:Tk0, Your A/C Balance: Tk1,234.00 TxnId:1234567890 Date:03-DEC-26 10:15:30 am.")
        assertEquals(TxnType.RECEIVED, t.type); assertEquals(500.0, t.amount, 0.001)
        assertEquals("1234567890", t.trxId); assertEquals("017123456789", t.counterparty)
    }

    @Test fun rocketCashOut() {
        assertEquals(TxnType.CASHOUT, ok(Provider.ROCKET, "Cash-Out Tk1,000.00 to A/C:018123456789 Fee:Tk18.00 Your A/C Balance: Tk216.00 TxnId:2234567890 Date:03-DEC-26 11:00:00 am.").type)
    }

    @Test fun upayReceived() {
        val t = ok(Provider.UPAY, "You have received Tk. 650.00 from 01912345678. TrxID: 01HXYZ1234. Balance: Tk. 1,650.00")
        assertEquals(TxnType.RECEIVED, t.type); assertEquals(650.0, t.amount, 0.001); assertEquals("01HXYZ1234", t.trxId)
    }

    @Test fun tallyPayReceived() {
        val t = ok(Provider.TALLYPAY, "You have received Tk 1,200.00 from 01812345678. Balance Tk 3,450.00. TrxID TP9K2M7Q1X at 08/12/2026 10:15")
        assertEquals(TxnType.RECEIVED, t.type); assertEquals(1200.0, t.amount, 0.001); assertEquals("TP9K2M7Q1X", t.trxId)
    }

    @Test fun tallyPayTransactionIdLabel() {
        val t = ok(Provider.TALLYPAY, "Money received successfully. Amount: BDT 850.00. From: 01712345678. Transaction ID: TLY12345678. Balance: BDT 2,000.00")
        assertEquals(TxnType.RECEIVED, t.type); assertEquals(850.0, t.amount, 0.001); assertEquals("TLY12345678", t.trxId)
    }

    @Test fun tallyPayBangla() {
        val t = ok(Provider.TALLYPAY, "আপনি ০১৮১২৩৪৫৬৭৮ থেকে ১,৫০০ টাকা পেয়েছেন। ব্যালেন্স ৩,০০০ টাকা। ট্রানজেকশন আইডি: TP77AB12CD")
        assertEquals(TxnType.RECEIVED, t.type); assertEquals(1500.0, t.amount, 0.001)
        assertEquals("TP77AB12CD", t.trxId); assertEquals("01812345678", t.counterparty)
    }

    @Test fun otpIgnored() {
        val r = SmsParser.parse(Provider.BKASH, "Your bKash verification code is 123456. Never share this code with anyone.")
        assertTrue(r is ParseResult.Ignored)
    }

    @Test fun promoIgnored() {
        assertTrue(SmsParser.parse(Provider.BKASH, "Get 10% cashback up to Tk 50 on payment at XYZ! Offer valid till 31 Dec.") is ParseResult.Ignored)
    }

    @Test fun brokenFormatFails() {
        assertTrue(SmsParser.parse(Provider.BKASH, "You have received Tk 1,500.00 from 01712345678. Balance Tk 2,000.00 at 03/12/2026") is ParseResult.Failed)
    }

    @Test fun senderMatching() {
        assertEquals(Provider.BKASH, Provider.bySender("bKash"))
        assertEquals(Provider.NAGAD, Provider.bySender("NAGAD"))
        assertEquals(Provider.ROCKET, Provider.bySender("16216"))
        assertEquals(Provider.UPAY, Provider.bySender("upay"))
        assertEquals(Provider.TALLYPAY, Provider.bySender("TallyPay"))
        assertEquals(Provider.TALLYPAY, Provider.bySender("Tally Pay"))
        assertNull(Provider.bySender("+8801712345678"))
        assertNull(Provider.bySender("bKash-Offer"))
    }
}
