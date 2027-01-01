package com.bigd2920.softwarefabriek.knownapps

import android.app.Activity
import android.content.ComponentName
import android.content.Intent
import android.content.pm.ActivityInfo
import android.content.pm.PackageInfo
import android.content.pm.PackageManager
import android.content.pm.ResolveInfo
import android.os.Build
import android.os.SystemClock
import app.tauri.annotation.Command
import app.tauri.annotation.TauriPlugin
import app.tauri.plugin.Invoke
import app.tauri.plugin.JSObject
import app.tauri.plugin.Plugin

/**
 * Only the fixed known package is observable/launchable; no arbitrary commands,
 * input intent, URI, package scan or externally supplied signer.
 */
@TauriPlugin
class KnownAppsPlugin(activity: Activity) : Plugin(activity) {
    companion object {
        private const val JOBHUNTER_PACKAGE = "com.bigd2920.jobhunter"

        // There is no trusted durable signing certificate yet. This immutable
        // source value stays null until separately reviewed, authenticated release
        // signing evidence exists. No preview/debug/TOFU signer is accepted.
        private val TRUSTED_JOBHUNTER_SIGNER_SHA256: String? = null
    }

    private sealed interface Inspection {
        data object NotInstalled : Inspection
        data object Unverified : Inspection
        data object Unsupported : Inspection
        data object Unavailable : Inspection
        data class Verified(val component: ComponentName) : Inspection
    }

    @Command
    fun observe(invoke: Invoke) {
        val origin = presentingActivity(invoke)
        if (!invoke.isContextual || origin == null ||
            origin.isFinishing || origin.isDestroyed
        ) {
            respond(invoke, "unavailable")
            return
        }
        val inspected = inspect(origin.packageManager)
        respond(invoke, observationStatus(inspected))
    }

    @Command
    fun launch(invoke: Invoke) {
        val startedAt=SystemClock.elapsedRealtime()
        val origin = presentingActivity(invoke)
        if (!invoke.isContextual || origin == null ||
            origin.isFinishing || origin.isDestroyed || !origin.hasWindowFocus()
        ) {
            respond(invoke, "unavailable")
            return
        }

        // A previous UI observation is never trusted as the launch decision.
        // Re-read the current signer and resolve one exact launcher component.
        val first = inspect(origin.packageManager)
        if (first !is Inspection.Verified) {
            respond(invoke, observationStatus(first))
            return
        }

        // Recheck the signer and component immediately before explicit launch.
        // Any disappearance, changed target, ambiguous target or signer mismatch
        // fails closed. No extras, URLs or package/activity args can enter here.
        val second = inspect(origin.packageManager)
        if (second !is Inspection.Verified || second.component != first.component) {
            respond(invoke, if (second is Inspection.Verified) "installed_unverified"
                else observationStatus(second))
            return
        }

        try {
            if (presentingActivity(invoke) !== origin || origin.isFinishing ||
                origin.isDestroyed || !origin.hasWindowFocus() ||
                SystemClock.elapsedRealtime()-startedAt > 2000L
            ) {
                respond(invoke, "unavailable")
                return
            }
            origin.startActivity(Intent.makeMainActivity(second.component))
            // Accepted by Android, not a claim that the destination opened.
            respond(invoke, "launch_requested")
        } catch (_: Exception) {
            respond(invoke, "launch_failed")
        }
    }

    private fun observationStatus(inspected: Inspection): String = when (inspected) {
        Inspection.NotInstalled -> "not_installed"
        Inspection.Unverified -> "installed_unverified"
        Inspection.Unsupported -> "unsupported"
        Inspection.Unavailable -> "unavailable"
        is Inspection.Verified -> "installed_verified"
    }

    private fun inspect(pm: PackageManager): Inspection {
        // Pre-28 signer APIs lack the current-signer interface we rely on.
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.P) return Inspection.Unsupported

        return try {
            val info = packageInfo(pm)
            if (info.packageName != JOBHUNTER_PACKAGE || !trustedCurrentSigner(info)) {
                return Inspection.Unverified
            }
            val component = uniqueLauncher(pm) ?: return Inspection.Unverified
            // Make sure resolution was not based on a stale signer observation.
            val current = packageInfo(pm)
            if (current.packageName != JOBHUNTER_PACKAGE || !trustedCurrentSigner(current)) {
                Inspection.Unverified
            } else {
                Inspection.Verified(component)
            }
        } catch (_: PackageManager.NameNotFoundException) {
            Inspection.NotInstalled
        } catch (_: Exception) {
            Inspection.Unavailable
        }
    }

    @Suppress("DEPRECATION")
    private fun packageInfo(pm: PackageManager): PackageInfo =
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            pm.getPackageInfo(JOBHUNTER_PACKAGE,
                PackageManager.PackageInfoFlags.of(PackageManager.GET_SIGNING_CERTIFICATES.toLong()))
        } else {
            pm.getPackageInfo(JOBHUNTER_PACKAGE, PackageManager.GET_SIGNING_CERTIFICATES)
        }

    private fun trustedCurrentSigner(info: PackageInfo): Boolean {
        if (TRUSTED_JOBHUNTER_SIGNER_SHA256 == null) return false
        val signing = info.signingInfo ?: return false
        if (signing.hasMultipleSigners()) return false
        val certificates = signing.apkContentsSigners?.map { it.toByteArray() } ?: return false
        return SignerPolicy.accepts(TRUSTED_JOBHUNTER_SIGNER_SHA256, certificates)
    }

    @Suppress("DEPRECATION")
    private fun queryActivities(pm: PackageManager, intent: Intent): List<ResolveInfo> =
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            pm.queryIntentActivities(intent, PackageManager.ResolveInfoFlags.of(0))
        } else {
            pm.queryIntentActivities(intent, 0)
        }

    @Suppress("DEPRECATION")
    private fun activityInfo(pm: PackageManager, target: ComponentName): ActivityInfo =
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            pm.getActivityInfo(target, PackageManager.ComponentInfoFlags.of(0))
        } else {
            pm.getActivityInfo(target, 0)
        }

    private fun validActivity(info: ActivityInfo): Boolean =
        info.packageName == JOBHUNTER_PACKAGE &&
            info.name.isNotBlank() && info.exported && info.enabled &&
            info.applicationInfo?.packageName == JOBHUNTER_PACKAGE &&
            info.applicationInfo?.enabled == true

    private fun uniqueLauncher(pm: PackageManager): ComponentName? {
        // Exact package-scoped launcher query; no general app enumeration.
        val query = Intent(Intent.ACTION_MAIN)
            .addCategory(Intent.CATEGORY_LAUNCHER)
            .setPackage(JOBHUNTER_PACKAGE)
        val results = queryActivities(pm, query)
        if (results.size != 1) return null
        val activity = results[0].activityInfo ?: return null
        if (!validActivity(activity)) return null
        val component = ComponentName(JOBHUNTER_PACKAGE, activity.name)
        val exact = try { activityInfo(pm, component) } catch (_: PackageManager.NameNotFoundException) { return null }
        if (!validActivity(exact) || exact.name != component.className) return null
        return component
    }

    private fun respond(invoke: Invoke, status: String) {
        val response = JSObject()
        // No package, activity, signatures/hashes, or exception messages
        // leave this native plugin. The Rust caller validates the enum.
        response.put("status", status)
        invoke.resolve(response)
    }
}
