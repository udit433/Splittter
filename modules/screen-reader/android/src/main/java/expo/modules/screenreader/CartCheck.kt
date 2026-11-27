package expo.modules.screenreader

/**
 * Decides whether a screen is a cart/checkout and whether enough of it has been captured to pay.
 * Text rules verified against real Instamart, Blinkit, Zepto, Flipkart Minutes and Zomato carts
 * (mirror script: scratchpad cart-check.js).
 */
internal object CartCheck {
  // A pay action or payable label; order-detail pages (which carry an order id) are not carts.
  private val CART = Regex("""to pay|pay now|place order|select payment method|proceed to pay|\bpay ₹""", RegexOption.IGNORE_CASE)
  // The same phrases as plain text, for a fast search of the live screen (case-insensitive substring).
  val HINTS = listOf("to pay", "pay now", "place order", "select payment method", "proceed to pay", "pay ₹")
  // The payable amount: "To Pay ₹247", "Grand total ₹439", "Total Amount\n₹420", "Pay ₹420",
  // or amount-then-label footers: "₹289.40\nTOTAL" (Zomato), "₹439\nTOTAL" (Blinkit).
  private val TOTAL = Regex(
    """(?:to pay|grand total|total amount|bill total|total bill|\bpay)\s*₹\s?[\d,]+|₹\s?[\d,.]+\s*total\b""",
    RegexOption.IGNORE_CASE
  )
  // The bill breakdown (Instamart, Blinkit, Flipkart) …
  private val BILL = Regex("""item total|items total|item bill|bill details|bill summary|price details|selling price""", RegexOption.IGNORE_CASE)
  // … or a stated item count, for carts that never show a breakdown (Zepto: "6 items").
  private val COUNT = Regex("""\b\d+\s+items?\b""", RegexOption.IGNORE_CASE)

  fun isCart(text: String, hasOrderId: Boolean) = !hasOrderId && CART.containsMatchIn(text)

  /**
   * Accumulates what a cart session has seen across scroll snapshots. Complete = the payable total
   * plus proof the item list was covered: a bill breakdown, a stated item count, or the cart's main
   * list reached its end (Zomato shows neither of the first two).
   */
  class Session(val pkg: String) {
    private var sawTotal = false
    private var sawEvidence = false

    fun add(text: String, listAtEnd: Boolean) {
      sawTotal = sawTotal || TOTAL.containsMatchIn(text)
      sawEvidence = sawEvidence || listAtEnd || BILL.containsMatchIn(text) || COUNT.containsMatchIn(text)
    }

    val complete get() = sawTotal && sawEvidence
  }
}
