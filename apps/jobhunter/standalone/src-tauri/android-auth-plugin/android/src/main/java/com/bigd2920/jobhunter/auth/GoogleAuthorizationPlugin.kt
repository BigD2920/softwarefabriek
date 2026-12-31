package com.bigd2920.jobhunter.auth

import android.app.Activity
import androidx.activity.result.ActivityResult
import androidx.activity.result.IntentSenderRequest
import app.tauri.annotation.ActivityCallback
import app.tauri.annotation.Command
import app.tauri.annotation.TauriPlugin
import app.tauri.plugin.Invoke
import app.tauri.plugin.JSArray
import app.tauri.plugin.JSObject
import app.tauri.plugin.Plugin
import com.google.android.gms.auth.api.identity.AuthorizationRequest
import com.google.android.gms.auth.api.identity.AuthorizationResult
import com.google.android.gms.auth.api.identity.Identity
import com.google.android.gms.common.api.Scope

/**
 * Foreground, contextual-only Google Play services authorization.
 * Kotlin callbacks resolve only the Rust-originating invocation.
 * No permissions are generated for this plugin's native command.
 */
@TauriPlugin
class GoogleAuthorizationPlugin(activity: Activity) : Plugin(activity) {
    // Fixed scope policy; never parsed from invoke arguments.
    private val requestedScopes = listOf(
        Scope("https://www.googleapis.com/auth/userinfo.email"),
        Scope("https://www.googleapis.com/auth/spreadsheets.readonly")
    )

    @Command
    fun authorize(invoke: Invoke) {
        // Require the real originating foreground Activity. A non-contextual
        // invocation must not accidentally present on another device window.
        val origin = presentingActivity(invoke)
        if (!invoke.isContextual || origin == null ||
            origin.isFinishing || origin.isDestroyed || !origin.hasWindowFocus()
        ) {
            unavailable(invoke)
            return
        }

        try {
            val request = AuthorizationRequest.builder()
                .setRequestedScopes(requestedScopes)
                .setOptOutIncludingGrantedScopes(true)
                .build()

            Identity.getAuthorizationClient(origin).authorize(request)
                .addOnSuccessListener { result ->
                    try {
                        val current = presentingActivity(invoke)
                        if (current == null || current !== origin ||
                            current.isFinishing || current.isDestroyed
                        ) {
                            unavailable(invoke)
                        } else if (result.hasResolution()) {
                            val pending = result.pendingIntent
                            if (pending == null) {
                                failed(invoke)
                            } else if (!current.hasWindowFocus()) {
                                unavailable(invoke)
                            } else {
                                val sender = IntentSenderRequest.Builder(pending.intentSender).build()
                                startIntentSenderForResult(invoke, sender, "authorizationResult")
                            }
                        } else {
                            resolveGrant(invoke, result)
                        }
                    } catch (_: Exception) {
                        failed(invoke)
                    }
                }
                .addOnFailureListener { failed(invoke) }
                .addOnCanceledListener { failed(invoke) }
        } catch (_: Exception) {
            failed(invoke)
        }
    }

    @ActivityCallback
    fun authorizationResult(invoke: Invoke, result: ActivityResult) {
        val origin = presentingActivity(invoke)
        if (!invoke.isContextual || origin == null ||
            origin.isFinishing || origin.isDestroyed
        ) {
            unavailable(invoke)
            return
        }
        val intent = result.data
        if (result.resultCode != Activity.RESULT_OK || intent == null) {
            failed(invoke)
            return
        }

        try {
            val authorization = Identity.getAuthorizationClient(origin)
                .getAuthorizationResultFromIntent(intent)
            resolveGrant(invoke, authorization)
        } catch (_: Exception) {
            failed(invoke)
        }
    }

    private fun resolveGrant(invoke: Invoke, result: AuthorizationResult) {
        // No auth-code/refresh-token flow or claim handling here. Rust checks
        // the grant's actual scopes and Google userinfo owner before any read.
        val accessToken = result.accessToken
        val scopes = result.grantedScopes
        if (accessToken.isNullOrBlank() || scopes.isNullOrEmpty()) {
            failed(invoke)
            return
        }
        val grant = JSObject()
        grant.put("accessToken", accessToken)
        grant.put("grantedScopes", JSArray(scopes))
        // In this plugin the only permitted caller is native Rust.
        invoke.resolve(grant)
    }

    private fun unavailable(invoke: Invoke) {
        invoke.reject("Native authorization unavailable", "UNAVAILABLE")
    }

    private fun failed(invoke: Invoke) {
        // Never log Google exception details, account data or credentials.
        invoke.reject("Google authorization not completed", "AUTHORIZATION_FAILED")
    }
}
