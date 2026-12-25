package app.minimal.steps

import android.Manifest
import android.content.Context
import android.os.Build
import android.os.Bundle
import com.google.android.gms.common.ConnectionResult
import com.google.android.gms.common.GoogleApiAvailability
import com.google.android.gms.fitness.FitnessLocal
import com.google.android.gms.fitness.LocalRecordingClient
import com.google.android.gms.fitness.data.LocalDataType
import com.google.android.gms.fitness.data.LocalField
import com.google.android.gms.fitness.request.LocalDataReadRequest
import com.google.android.gms.tasks.Task
import expo.modules.interfaces.permissions.Permissions
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.util.concurrent.TimeUnit

/**
 * Steps counted by Google Play services through the Recording API on mobile. Counting
 * belongs to Play services, so it goes on while this app is closed and after a restart.
 */
class StepCounterModule : Module() {
  private val context: Context get() = requireNotNull(appContext.reactContext).applicationContext
  private val client: LocalRecordingClient get() = FitnessLocal.getLocalRecordingClient(context)

  override fun definition() = ModuleDefinition {
    Name("StepCounter")

    /** "ready", "update" when Play services is too old, or "missing" without it. */
    AsyncFunction("availability") {
      when (
        GoogleApiAvailability.getInstance().isGooglePlayServicesAvailable(
          context,
          LocalRecordingClient.LOCAL_RECORDING_CLIENT_STEPS_MIN_VERSION_CODE
        )
      ) {
        ConnectionResult.SUCCESS -> "ready"
        ConnectionResult.SERVICE_VERSION_UPDATE_REQUIRED,
        ConnectionResult.SERVICE_UPDATING -> "update"
        else -> "missing"
      }
    }

    AsyncFunction("getPermission") { promise: Promise ->
      if (runtimePermission) {
        Permissions.getPermissionsWithPermissionsManager(
          appContext.permissions, promise, Manifest.permission.ACTIVITY_RECOGNITION
        )
      } else promise.resolve(grantedAtInstall())
    }

    AsyncFunction("requestPermission") { promise: Promise ->
      if (runtimePermission) {
        Permissions.askForPermissionsWithPermissionsManager(
          appContext.permissions, promise, Manifest.permission.ACTIVITY_RECOGNITION
        )
      } else promise.resolve(grantedAtInstall())
    }

    /** Asking again while already subscribed changes nothing and keeps the history. */
    AsyncFunction("subscribe") { promise: Promise ->
      settle(promise) { client.subscribe(LocalDataType.TYPE_STEP_COUNT_DELTA) }
    }

    AsyncFunction("unsubscribe") { promise: Promise ->
      settle(promise) { client.unsubscribe(LocalDataType.TYPE_STEP_COUNT_DELTA) }
    }

    /** Steps in each hour from [start] to [end], both in epoch milliseconds. */
    AsyncFunction("read") { start: Double, end: Double, promise: Promise ->
      try {
        val request = LocalDataReadRequest.Builder()
          .aggregate(LocalDataType.TYPE_STEP_COUNT_DELTA)
          .bucketByTime(1, TimeUnit.HOURS)
          .setTimeRange(start.toLong(), end.toLong(), TimeUnit.MILLISECONDS)
          .build()
        client.readData(request)
          .addOnSuccessListener { response ->
            try {
              promise.resolve(response.buckets.map { bucket ->
                mapOf(
                  "start" to bucket.getStartTime(TimeUnit.MILLISECONDS).toDouble(),
                  "steps" to bucket.dataSets.sumOf { set ->
                    set.dataPoints.sumOf { it.getValue(LocalField.FIELD_STEPS).asInt() }
                  }
                )
              })
            } catch (error: RuntimeException) { fail(promise, error) }
          }
          .addOnFailureListener { fail(promise, it) }
      } catch (error: RuntimeException) { fail(promise, error) }
    }
  }

  private val runtimePermission get() = Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q

  private fun grantedAtInstall() = Bundle().apply {
    putString("status", "granted")
    putString("expires", "never")
    putBoolean("granted", true)
    putBoolean("canAskAgain", true)
  }

  private fun settle(promise: Promise, start: () -> Task<Void>) {
    try {
      start()
        .addOnSuccessListener { promise.resolve(null) }
        .addOnFailureListener { fail(promise, it) }
    } catch (error: RuntimeException) { fail(promise, error) }
  }

  private fun fail(promise: Promise, error: Exception) =
    promise.reject("ERR_STEP_COUNTER", error.message ?: "Step counting is unavailable.", error)
}
