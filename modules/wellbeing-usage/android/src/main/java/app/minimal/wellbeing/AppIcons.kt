package app.minimal.wellbeing

import android.content.Context
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.graphics.Canvas
import android.util.Base64
import android.util.LruCache
import java.io.ByteArrayOutputStream
import java.util.concurrent.TimeUnit

internal object AppIcons {
  private const val SIZE = 64
  private val expiration = TimeUnit.MINUTES.toMillis(5)
  private data class Icon(val updated: Long, val readAt: Long, val uri: String)
  private val cache = object : LruCache<String, Icon>(512 * 1024) {
    override fun sizeOf(key: String, value: Icon) = value.uri.length * 2
  }

  @Suppress("DEPRECATION")
  fun read(context: Context, packages: List<String>): Map<String, String> = buildMap {
    val pm = context.packageManager
    val now = android.os.SystemClock.elapsedRealtime()
    for (pkg in packages.distinct().take(32)) {
      try {
        val info = pm.getPackageInfo(pkg, 0)
        val application = info.applicationInfo ?: continue
        if (application.icon == 0) continue
        val existing = cache.get(pkg)
        if (existing != null && existing.updated == info.lastUpdateTime && now - existing.readAt < expiration) {
          put(pkg, existing.uri)
          continue
        }
        val drawable = pm.getApplicationIcon(application)
        val bitmap = Bitmap.createBitmap(SIZE, SIZE, Bitmap.Config.ARGB_8888)
        val uri = try {
          val canvas = Canvas(bitmap)
          val largest = maxOf(drawable.intrinsicWidth, drawable.intrinsicHeight, 1)
          val width = if (drawable.intrinsicWidth > 0) SIZE * drawable.intrinsicWidth / largest else SIZE
          val height = if (drawable.intrinsicHeight > 0) SIZE * drawable.intrinsicHeight / largest else SIZE
          val left = (SIZE - width) / 2
          val top = (SIZE - height) / 2
          drawable.setBounds(left, top, left + width, top + height)
          drawable.draw(canvas)
          val output = ByteArrayOutputStream()
          bitmap.compress(Bitmap.CompressFormat.PNG, 100, output)
          "data:image/png;base64," + Base64.encodeToString(output.toByteArray(), Base64.NO_WRAP)
        } finally {
          bitmap.recycle()
        }
        cache.put(pkg, Icon(info.lastUpdateTime, now, uri))
        put(pkg, uri)
      } catch (_: PackageManager.NameNotFoundException) {
        cache.remove(pkg)
      } catch (_: SecurityException) {
        cache.remove(pkg)
      } catch (_: android.content.res.Resources.NotFoundException) {
        cache.remove(pkg)
      }
    }
  }
}
