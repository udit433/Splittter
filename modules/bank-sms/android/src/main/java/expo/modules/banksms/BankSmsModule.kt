package expo.modules.banksms

import android.content.Context
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class BankSmsModule : Module() {
  private val context: Context
    get() = requireNotNull(appContext.reactContext) { "React context not available" }

  override fun definition() = ModuleDefinition {
    Name("BankSms")

    // Debit SMS saved by SmsReceiver, oldest first.
    Function("getMessages") {
      (SmsReceiver.inbox(context).listFiles() ?: emptyArray()).sortedBy { it.name }.map { f ->
        val text = f.readText()
        mapOf(
          "id" to f.nameWithoutExtension,
          "receivedAt" to f.name.substringBefore('-').toDouble(),
          "sender" to text.substringBefore('\n'),
          "body" to text.substringAfter('\n')
        )
      }
    }
  }
}
