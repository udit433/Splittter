# PdfBox-Android reads JPEG 2000 images only when the optional JP2ForAndroid library is present; without it
# those images are skipped (its README). Statements have none, so let R8 build without that library.
-dontwarn com.gemalto.jp2.**
# Keep PdfBox whole so the release build's shrinking can't strip classes it looks up at run time.
-keep class com.tom_roush.pdfbox.** { *; }
-keep class com.tom_roush.fontbox.** { *; }
