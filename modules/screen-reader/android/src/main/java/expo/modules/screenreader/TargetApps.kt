package expo.modules.screenreader

/** The shopping/food apps capture works in. Also listed in screen_dump_config.xml (packageNames). */
internal object TargetApps {
  // Exact package ids are unverified for some, so match by keyword (Blinkit's id contains "grofers").
  private val KEYWORDS = listOf("zepto", "grofers", "blinkit", "swiggy", "zomato", "flipkart", "rapido", "ownly")

  fun isTarget(pkg: String) = KEYWORDS.any { pkg.contains(it, ignoreCase = true) }
}
