package expo.modules.banksms

import android.Manifest
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.provider.Telephony
import java.io.File

/**
 * Saves incoming bank debit SMS (any common wording, see isDebit) to filesDir/bank-sms/<time>-<sender hash>.txt as
 * "<sender>\n<body>", and (if notifications are allowed) posts "New payment, tap to split", which opens
 * Splitter's review screen. Splitter parses them (src/sms/) when it opens; other SMS are never stored.
 * Files older than 6 months are deleted.
 */
class SmsReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    if (intent.action != Telephony.Sms.Intents.SMS_RECEIVED_ACTION) return
    val parts = Telephony.Sms.Intents.getMessagesFromIntent(intent) ?: return
    // A long SMS arrives in parts; join them per sender.
    parts.groupBy { it.originatingAddress ?: "" }.forEach { (sender, msgs) ->
      val body = msgs.joinToString("") { it.messageBody ?: "" }
      if (!isDebit(body)) return@forEach
      val dir = inbox(context).apply { mkdirs() }
      val now = System.currentTimeMillis()
      val id = "$now-${sender.hashCode().toUInt()}"
      File(dir, "$id.txt").writeText("$sender\n$body")
      dir.listFiles()?.sortedByDescending { it.name }?.drop(MAX_KEPT)?.forEach { it.delete() }
      dir.listFiles()?.filter { (it.name.substringBefore('-').toLongOrNull() ?: now) < now - KEEP_MS }?.forEach { it.delete() }
      // Only verified bank senders get a notification; others are kept for the owner to check in the app.
      if (BANK_SENDER.matches(sender.trim())) notify(context, id, body)
    }
  }

  private fun notify(ctx: Context, id: String, body: String) {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
      ctx.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED
    ) return
    val nm = ctx.getSystemService(NotificationManager::class.java)
    val builder = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      nm.createNotificationChannel(NotificationChannel(CHANNEL, "New payments", NotificationManager.IMPORTANCE_DEFAULT))
      Notification.Builder(ctx, CHANNEL)
    } else {
      @Suppress("DEPRECATION") Notification.Builder(ctx)
    }
    // Opens only Splitter (setPackage); the link carries just the SMS file name.
    val open = Intent(Intent.ACTION_VIEW, Uri.parse("splitter://review?id=${Uri.encode(id)}"))
      .setPackage(ctx.packageName)
      .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    val tap = PendingIntent.getActivity(ctx, id.hashCode(), open, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
    val amount = AMOUNT.find(body)?.groupValues?.drop(1)?.firstOrNull { it.isNotEmpty() }
    val notice = builder
      .setSmallIcon(ctx.applicationInfo.icon)
      .setContentTitle(if (amount != null) "₹$amount paid" else "New payment")
      .setContentText("Tap to split it")
      .setContentIntent(tap)
      .setAutoCancel(true)
      .setVisibility(Notification.VISIBILITY_PRIVATE) // nothing shown on the lock screen
      .build()
    nm.notify(id.hashCode(), notice)
  }

  companion object {
    // Same patterns as src/sms/parseBankSms.ts (a unit test checks they match): a debit word, an amount and a
    // masked account/card number, and not an OTP, credit, reminder, failed or reversed payment.
    private val DEBIT_WORD = Regex("""\b(?:debited|debit|spent|sent|paid|withdrawn|deducted|purchase|txn of|transaction of)\b""", RegexOption.IGNORE_CASE)
    private val NOT_A_DEBIT = Regex("""\b(?:otp|one time password|will be debited|to be debited|is due|declined|failed|unsuccessful|reversed|refunded|received|requested|credited to your)\b""", RegexOption.IGNORE_CASE)
    private val BANK_MARK = Regex("""(?:^|[^a-z0-9])[x*]+\d{3,6}|ending\s*(?:with\s*)?\d{4}|card\s*(?:no\.?\s*)?\d{4}""", RegexOption.IGNORE_CASE)
    private val AMOUNT = Regex("""(?:\b(?:rs\.?|inr)|₹)\s*(\d[\d,]*(?:\.\d{1,2})?)|\bdebited by\s*(\d[\d,]*(?:\.\d{1,2})?)""", RegexOption.IGNORE_CASE)

    // Same as src/sms/senders.ts (a unit test checks they match).
    private val BANK_SENDER = Regex("""^(?:[A-Z]{2}-)?(?:ICICIT|ICICIB|SBIINB|SBIBNK|SBYONO|ATMSBI|SBIPSG|CBSSBI|SBICRD)(?:-[ST])?$""", RegexOption.IGNORE_CASE)

    fun isDebit(body: String) = DEBIT_WORD.containsMatchIn(body) && !NOT_A_DEBIT.containsMatchIn(body) &&
      BANK_MARK.containsMatchIn(body) && AMOUNT.containsMatchIn(body)
    private const val MAX_KEPT = 500
    private const val KEEP_MS = 183L * 86_400_000L // 6 months, same as src/data/payments.ts
    private const val CHANNEL = "payments"

    fun inbox(ctx: Context) = File(ctx.filesDir, "bank-sms")
  }
}
