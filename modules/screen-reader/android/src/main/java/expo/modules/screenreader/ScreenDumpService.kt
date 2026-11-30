package expo.modules.screenreader

import android.accessibilityservice.AccessibilityService
import android.content.Context
import android.graphics.Rect
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.text.Spanned
import android.text.style.StrikethroughSpan
import android.view.accessibility.AccessibilityEvent
import android.view.accessibility.AccessibilityNodeInfo
import android.view.accessibility.AccessibilityNodeInfo.AccessibilityAction
import java.io.File

/**
 * Phase 0 spike: when a shopping/food app shows an order or cart screen, saves its visible text to
 * filesDir/screen-dumps/<package>/<order id or "screen">-<timestamp>.txt.
 *
 * While on it shows a status icon (CaptureOverlay: S, then ⏳ / ↓ on a cart, ✓ once the cart is fully
 * captured). It stays on in the app (back to the store, add something, cart again → captured again) and
 * turns itself off (icon gone) when you tap a pay button, when a card/UPI entry screen shows (never
 * saved), or as soon as another app (GPay) comes to the front of a captured cart, because payment/bank
 * apps refuse to work while any accessibility service is on. AppWatcher switches it on only while a
 * shopping/food app is in front, and off when you leave it.
 */
class ScreenDumpService : AccessibilityService() {
  private val handler = Handler(Looper.getMainLooper())
  private val lastText = mutableMapOf<String, String>()
  private val lastOrder = mutableMapOf<String, Pair<String, Long>>() // package -> (order id, seen at)
  private var pending: Runnable? = null
  private var firstEventAt = 0L

  private val overlay by lazy { CaptureOverlay(this) }
  private var cart: CartCheck.Session? = null
  private var finishing = false // turning itself off
  private var focusMisses = 0
  private var lastQuickCheck = 0L

  // While a cart is open: back to the plain S icon once the user has left that app. Once the cart is
  // captured (✓), checked faster and off at once: the next app is likely GPay, opened by the pay button.
  private val focusWatch = object : Runnable {
    override fun run() {
      val session = cart ?: return
      val active = rootInActiveWindow?.packageName?.toString()
      if (session.complete) {
        if (active != null && active != session.pkg) turnOff() else handler.postDelayed(this, LEAVE_CHECK_MS)
        return
      }
      focusMisses = if (active == session.pkg) 0 else focusMisses + 1
      if (focusMisses >= 2) endCart() else handler.postDelayed(this, FOCUS_CHECK_MS)
    }
  }

  override fun onServiceConnected() {
    super.onServiceConnected()
    overlay.show(CaptureOverlay.State.ACTIVE) // visible for as long as capture is on
    // Switched on with the app already open (AppWatcher): read the screen now, not at the next change.
    handler.postDelayed({ rootInActiveWindow?.packageName?.let { onAppScreen(it.toString()) } }, CONNECT_CHECK_MS)
  }

  override fun onAccessibilityEvent(event: AccessibilityEvent) {
    val pkg = event.packageName?.toString() ?: return
    if (event.eventType == AccessibilityEvent.TYPE_VIEW_CLICKED) {
      // Paying: off before the payment app opens. The screen change that follows is read as usual.
      if (!finishing && cart?.pkg == pkg && isPayTap(event)) turnOff()
      return
    }
    onAppScreen(pkg)
  }

  private fun isPayTap(event: AccessibilityEvent): Boolean {
    val texts = event.text.map { it.toString() }.toMutableList()
    event.contentDescription?.let { texts.add(it.toString()) }
    event.source?.let { collect(it, texts) }
    return texts.any { PAY_TAP.containsMatchIn(it) }
  }

  // Off at once (icon gone); AppWatcher switches it back on when you return to the app from another one.
  private fun turnOff() {
    if (finishing) return
    finishing = true
    handler.removeCallbacksAndMessages(null)
    overlay.hide()
    disableSelf()
  }

  private fun onAppScreen(pkg: String) {
    if (finishing || !TargetApps.isTarget(pkg)) return
    val now = SystemClock.uptimeMillis()
    if (cart?.pkg == pkg) {
      if (cart?.complete != true) overlay.show(CaptureOverlay.State.CAPTURING) // ✓ stays steady once captured
    } else if (now - lastQuickCheck >= QUICK_CHECK_MS) {
      // Show ⏳ as soon as a cart opens, without waiting for the debounced full read below.
      lastQuickCheck = now
      if (looksLikeCart(pkg)) {
        startCart(pkg)
        overlay.show(CaptureOverlay.State.CAPTURING)
      }
    }
    // Debounce bursts of content-changed events, but never wait longer than MAX_WAIT_MS:
    // screens with banners or live timers never go quiet.
    val p = pending
    if (p == null) firstEventAt = now else handler.removeCallbacks(p)
    val delay = minOf(DEBOUNCE_MS, MAX_WAIT_MS - (now - firstEventAt)).coerceAtLeast(0L)
    pending = Runnable { pending = null; dump(pkg) }.also { handler.postDelayed(it, delay) }
  }

  // Every window of the app: dialogs and bottom sheets are separate windows.
  private fun appRoots(pkg: String) = windows.mapNotNull { it.root }.filter { it.packageName?.toString() == pkg }
    .ifEmpty { listOfNotNull(rootInActiveWindow?.takeIf { it.packageName?.toString() == pkg }) }

  // Fast: the app searches its own views, so there's no node-by-node walk of the whole screen.
  private fun looksLikeCart(pkg: String) =
    appRoots(pkg).any { root -> CartCheck.HINTS.any { root.findAccessibilityNodeInfosByText(it).isNotEmpty() } }

  private fun dump(pkg: String) {
    val roots = appRoots(pkg)
    val lines = mutableListOf<String>()
    roots.forEach { collect(it, lines) }
    val text = lines.joinToString("\n")
    // Card / UPI entry inside the shopping app: never saved, and capture goes off before anything is typed.
    if (PAYMENT_ENTRY.containsMatchIn(text)) {
      turnOff()
      return
    }
    val id = ORDER_ID.find(text)?.groupValues?.get(1)
    val isCart = CartCheck.isCart(text, hasOrderId = id != null)
    if (isCart) onCartSnapshot(pkg, text, mainListAtEnd(roots)) else if (cart?.pkg == pkg) endCart()
    // Keep order pages (top shows the id, bottom shows the bill) and carts; drop home/listing screens.
    if (id == null && !isCart && !ORDER_SCREEN.containsMatchIn(text)) {
      // Diagnostics: overwrite one file per app with the latest dropped screen, so a screen that
      // never gets captured (e.g. Swiggy food) can be inspected without saving every screen.
      File(File(dumpDir(this), pkg).apply { mkdirs() }, SKIPPED_FILE)
        .writeText(text.ifEmpty { describe(roots) })
      if (cart == null && !finishing) overlay.show(CaptureOverlay.State.ACTIVE) // left an order page
      return
    }
    // Order page: ↓ until its bill section has been read, then ✓.
    if (!isCart && !finishing) {
      overlay.show(if (ORDER_SCREEN.containsMatchIn(text)) CaptureOverlay.State.DONE else CaptureOverlay.State.SCROLL_DOWN)
    }
    if (text == lastText[pkg]) return
    lastText[pkg] = text

    // Apps only expose what's on screen, so a long order arrives as several scroll snapshots.
    // Save each one; a bill-only snapshot right after an id was seen belongs to that order.
    val now = SystemClock.uptimeMillis()
    val orderId = if (isCart) null else id ?: lastOrder[pkg]?.takeIf { now - it.second < SAME_ORDER_MS }?.first
    if (orderId != null) lastOrder[pkg] = orderId to now
    val dir = File(dumpDir(this), pkg).apply { mkdirs() }
    val name = orderId ?: if (isCart) "cart" else "screen"
    File(dir, "$name-${System.currentTimeMillis()}.txt").writeText(text)
    // Kept for a week and a day: the SBI statement comes weekly, and its payments are matched to these then.
    val keepFrom = System.currentTimeMillis() - KEEP_MS
    dir.listFiles()?.sortedByDescending { it.lastModified() }?.forEachIndexed { i, f ->
      if (i >= MAX_PER_APP || f.lastModified() < keepFrom) f.delete()
    }
  }

  private fun onCartSnapshot(pkg: String, text: String, listAtEnd: Boolean) {
    if (finishing) return // a dump queued before turning off can still arrive
    val session = cart?.takeIf { it.pkg == pkg } ?: startCart(pkg)
    session.add(text, listAtEnd)
    if (!session.complete) {
      overlay.show(CaptureOverlay.State.SCROLL_DOWN)
      return
    }
    // Everything needed is saved (this snapshot is written right after this call). ✓ stays while you're
    // on the cart; edits are captured again. focusWatch now checks faster for the payment app.
    overlay.show(CaptureOverlay.State.DONE)
    handler.removeCallbacks(focusWatch)
    handler.post(focusWatch)
  }

  private fun startCart(pkg: String) = CartCheck.Session(pkg).also {
    cart = it
    focusMisses = 0
    handler.removeCallbacks(focusWatch)
    handler.postDelayed(focusWatch, FOCUS_CHECK_MS)
  }

  private fun endCart() {
    cart = null
    handler.removeCallbacks(focusWatch)
    overlay.show(CaptureOverlay.State.ACTIVE) // still on, just not on a cart
  }

  // True when the screen's main (largest) scrollable list can't scroll further down, or nothing scrolls.
  private fun mainListAtEnd(roots: List<AccessibilityNodeInfo>): Boolean {
    var main: AccessibilityNodeInfo? = null
    var mainArea = 0
    val bounds = Rect()
    fun walk(node: AccessibilityNodeInfo) {
      if (node.isScrollable) {
        node.getBoundsInScreen(bounds)
        val area = bounds.width() * bounds.height()
        if (area > mainArea) {
          main = node
          mainArea = area
        }
      }
      for (i in 0 until node.childCount) node.getChild(i)?.let { walk(it) }
    }
    roots.forEach { walk(it) }
    val list = main ?: return true
    return !list.actionList.contains(AccessibilityAction.ACTION_SCROLL_FORWARD)
  }

  private fun collect(node: AccessibilityNodeInfo, out: MutableList<String>) {
    val text = node.text?.let { markStruck(it) }?.trim()
    val desc = node.contentDescription?.toString()?.trim()
    if (!text.isNullOrEmpty()) out.add(text) else if (!desc.isNullOrEmpty()) out.add(desc)
    for (i in 0 until node.childCount) node.getChild(i)?.let { collect(it, out) }
  }

  // Crossed-out prices ("₹1035 ₹687") arrive as a StrikethroughSpan when the app styles text that
  // way; wrap them as "~~₹1035~~" so the extractor knows it's the original price. Text drawn with a
  // strike-through paint flag carries no span and stays unmarked.
  private fun markStruck(text: CharSequence): String {
    if (text !is Spanned) return text.toString()
    val ranges = text.getSpans(0, text.length, StrikethroughSpan::class.java)
      .map { text.getSpanStart(it) to text.getSpanEnd(it) }
      .filter { (start, end) -> start in 0 until end }
    if (ranges.isEmpty()) return text.toString()
    val out = StringBuilder(text)
    ranges.sortedByDescending { it.first }.forEach { (start, end) ->
      out.insert(end, "~~")
      out.insert(start, "~~")
    }
    return out.toString()
  }

  // For screens with no readable text: which views are there (WebView, Flutter, Compose…)?
  private fun describe(roots: List<AccessibilityNodeInfo>): String {
    val classes = mutableMapOf<String, Int>()
    fun walk(node: AccessibilityNodeInfo) {
      val c = node.className?.toString() ?: "?"
      classes[c] = (classes[c] ?: 0) + 1
      for (i in 0 until node.childCount) node.getChild(i)?.let { walk(it) }
    }
    roots.forEach { walk(it) }
    return "NO READABLE TEXT. windows=${windows.size}, app roots=${roots.size}\n" +
      classes.entries.sortedByDescending { it.value }.joinToString("\n") { "${it.value} × ${it.key}" }
  }

  override fun onInterrupt() {}

  override fun onDestroy() {
    handler.removeCallbacksAndMessages(null)
    overlay.hide() // off: the icon goes
    super.onDestroy()
  }

  companion object {
    // Order/cart screens carry a bill section; home/listing screens don't. Verified on Instamart,
    // Ownly, Zepto and Flipkart Minutes order pages. Cart keywords ("to pay") are unverified.
    private val ORDER_SCREEN = Regex(
      "grand total|bill total|total bill|total amount|item total|item bill|to pay|bill summary|bill details|price details",
      RegexOption.IGNORE_CASE
    )
    // Matches "ORDER #2541…", "Order #HSML…", "Order id OD43…".
    // A pay button ("Pay ₹247", "Pay Now", "Place Order", "Proceed to pay"); not the "To Pay" bill line.
    private val PAY_TAP = Regex("place order|proceed to pay|(?<!to )\\bpay\\b", RegexOption.IGNORE_CASE)
    // Card or UPI details being entered: never read or saved.
    private val PAYMENT_ENTRY = Regex("\\bcvv\\b|card number|enter upi id|upi pin", RegexOption.IGNORE_CASE)
    private val ORDER_ID = Regex("""order\s*(?:#|id)\s*:?\s*#?\s*([A-Za-z0-9]{8,})""", RegexOption.IGNORE_CASE)

    private const val DEBOUNCE_MS = 500L
    private const val MAX_WAIT_MS = 1500L
    private const val SAME_ORDER_MS = 60_000L
    private const val KEEP_MS = 8 * 24 * 60 * 60_000L // matches RECENT_MS in src/data/payments.ts
    private const val MAX_PER_APP = 1000 // safety cap (a few MB of text per app)
    private const val SKIPPED_FILE = "last-skipped.txt"
    private const val FOCUS_CHECK_MS = 1000L
    private const val LEAVE_CHECK_MS = 200L
    private const val QUICK_CHECK_MS = 300L
    private const val CONNECT_CHECK_MS = 500L

    fun dumpDir(ctx: Context) = File(ctx.filesDir, "screen-dumps")
  }
}
