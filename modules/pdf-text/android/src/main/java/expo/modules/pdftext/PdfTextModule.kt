package expo.modules.pdftext

import android.content.Context
import android.net.Uri
import com.tom_roush.pdfbox.android.PDFBoxResourceLoader
import com.tom_roush.pdfbox.pdmodel.PDDocument
import com.tom_roush.pdfbox.pdmodel.encryption.InvalidPasswordException
import com.tom_roush.pdfbox.text.PDFTextStripper
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class WrongPasswordException : CodedException("WRONG_PASSWORD", "The PDF password is wrong", null)

/**
 * Text of a PDF the user shared or picked (a content:// or file:// URI), opened with its password if it has one.
 * Read on the phone only; nothing is sent anywhere. Used for bank statements (src/statement/).
 */
class PdfTextModule : Module() {
  private val context: Context
    get() = requireNotNull(appContext.reactContext) { "React context not available" }

  override fun definition() = ModuleDefinition {
    Name("PdfText")

    AsyncFunction("extractText") { uri: String, password: String ->
      PDFBoxResourceLoader.init(context)
      val input = requireNotNull(context.contentResolver.openInputStream(Uri.parse(uri))) { "Can't open the file" }
      input.use { stream ->
        try {
          PDDocument.load(stream, password).use { doc ->
            PDFTextStripper().apply { sortByPosition = true }.getText(doc)
          }
        } catch (e: InvalidPasswordException) {
          throw WrongPasswordException()
        }
      }
    }
  }
}
