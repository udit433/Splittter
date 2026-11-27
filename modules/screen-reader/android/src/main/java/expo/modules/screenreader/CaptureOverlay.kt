package expo.modules.screenreader

import android.accessibilityservice.AccessibilityService
import android.content.Context
import android.graphics.Color
import android.graphics.PixelFormat
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.view.ContextThemeWrapper
import android.view.Gravity
import android.view.View
import android.view.WindowManager
import android.widget.FrameLayout
import android.widget.ProgressBar
import android.widget.TextView

/**
 * Small status circle on the right edge, shown for as long as capture is on (gone = off, safe to pay):
 * S = on, watching; spinner = reading a cart; ↓ = scroll down to the bill; ✓ = cart captured
 * (capture then turns off and the circle goes).
 * An accessibility overlay needs no extra permission; taps pass through it.
 */
internal class CaptureOverlay(private val service: AccessibilityService) {
  enum class State { ACTIVE, CAPTURING, SCROLL_DOWN, DONE }

  private val wm = service.getSystemService(Context.WINDOW_SERVICE) as WindowManager
  private val density = service.resources.displayMetrics.density
  private var root: FrameLayout? = null
  private lateinit var spinner: ProgressBar
  private lateinit var label: TextView
  private lateinit var circle: GradientDrawable

  fun show(state: State) {
    if (root == null) create()
    spinner.visibility = if (state == State.CAPTURING) View.VISIBLE else View.GONE
    label.visibility = if (state == State.CAPTURING) View.GONE else View.VISIBLE
    label.text = when (state) {
      State.ACTIVE -> "S"
      State.DONE -> "✓"
      else -> "↓"
    }
    label.setTextColor(if (state == State.ACTIVE) TEAL else Color.WHITE)
    circle.setColor(
      when (state) {
        State.ACTIVE, State.CAPTURING -> Color.WHITE
        State.SCROLL_DOWN -> Color.rgb(245, 158, 11) // amber
        State.DONE -> Color.rgb(22, 163, 74) // green
      }
    )
  }

  fun hide() {
    root?.let { wm.removeView(it) }
    root = null
  }

  private fun dp(v: Int) = (v * density).toInt()

  private fun create() {
    val ctx = ContextThemeWrapper(service, android.R.style.Theme_DeviceDefault_Light)
    circle = GradientDrawable().apply {
      shape = GradientDrawable.OVAL
      setStroke(dp(2), TEAL) // Splitter's colour
    }
    spinner = ProgressBar(ctx).apply { isIndeterminate = true }
    label = TextView(ctx).apply {
      setTextColor(Color.WHITE)
      textSize = 24f
      typeface = Typeface.DEFAULT_BOLD
      gravity = Gravity.CENTER
    }
    val size = dp(48)
    val view = FrameLayout(ctx).apply {
      background = circle
      elevation = dp(6).toFloat()
      addView(spinner, FrameLayout.LayoutParams(dp(28), dp(28), Gravity.CENTER))
      addView(label, FrameLayout.LayoutParams(size, size, Gravity.CENTER))
    }
    val params = WindowManager.LayoutParams(
      size,
      size,
      WindowManager.LayoutParams.TYPE_ACCESSIBILITY_OVERLAY,
      WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or
        WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE or
        WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,
      PixelFormat.TRANSLUCENT
    ).apply {
      gravity = Gravity.TOP or Gravity.END
      x = dp(8)
      y = service.resources.displayMetrics.heightPixels / 3
    }
    wm.addView(view, params)
    root = view
  }

  private companion object {
    val TEAL = Color.rgb(14, 124, 102) // same as the app's primary colour
  }
}
