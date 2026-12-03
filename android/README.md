# MAS CRM — Android অ্যাপ

এখনকার CRM (crm.muftiabdussabur.com) একটি Android অ্যাপের ভেতরে চলে, সঙ্গে বিকাশ/নগদ/রকেট/উপায়-এর লেনদেন SMS নিজে থেকে ধরে CRM-এ পাঠায়।

## কীভাবে কাজ করে
1. `SmsReceiver` — নতুন SMS এলে (অ্যাপ বন্ধ থাকলেও) শুধু অনুমোদিত sender (`bKash`, `NAGAD`, `16216`, `upay`) যাচাই করে।
2. `SmsParser` — টাকা, TrxID, ধরন, নম্বর, চার্জ, ব্যালেন্স বের করে। OTP/অফার SMS বাদ। পড়া না গেলে "পড়া যায়নি" তালিকায় যায়।
3. Room ডাটাবেজ — `(provider, trxId)` ইউনিক, তাই duplicate হয় না। ইন্টারনেট ছাড়াও জমা থাকে।
4. `SyncWorker` — CRM-এর `/api/sms/ingest`-এ পাঠায় (ডিভাইস key দিয়ে), আর অ্যাডমিনের নোটিফিকেশন এনে ফোনে দেখায়।
5. CRM → **SMS লেনদেন** পাতা: ড্যাশবোর্ড, ফিল্টার, CSV/PDF, যুক্ত ফোন; পেমেন্ট পাতায় "✓ SMS-এ মিলেছে" চিহ্ন।

## নতুন provider যোগ
`sms/Parsers.kt`-এ `Provider` enum-এ একটি লাইন যোগ করুন (sender ID সহ), দরকার হলে নিজস্ব `typeRules`। `SmsParserTest`-এ উদাহরণ SMS দিয়ে টেস্ট লিখুন। CRM-এর `sms_transactions.provider` check-এও নামটি যোগ করতে হবে।

## বিল্ড
GitHub Actions (`.github/workflows/android-apk.yml`) `android/` বদলালেই APK বানিয়ে Release-এ দেয়:
https://github.com/ontohinsabur/mufti-abdus-sabur/releases/latest/download/MAS-CRM.apk

স্থায়ী সাইনিং key-এর জন্য repo secrets: `ANDROID_KEYSTORE_B64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`।
