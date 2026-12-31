package com.bigd2920.softwarefabriek.knownapps

import java.security.MessageDigest
import org.junit.Assert.*
import org.junit.Test

class SignerPolicyTest {
    private val fakeCurrent = "synthetic fixture only".toByteArray()
    private val fakeDifferent = "different fixture".toByteArray()
    private val pin = MessageDigest.getInstance("SHA-256").digest(fakeCurrent)
        .joinToString("") { "%02x".format(it.toInt() and 0xff) }

    @Test
    fun disabledMissingOrMalformedPinsFailClosed() {
        assertFalse(SignerPolicy.accepts(null, listOf(fakeCurrent)))
        assertFalse(SignerPolicy.accepts("", listOf(fakeCurrent)))
        assertFalse(SignerPolicy.accepts("invalid", listOf(fakeCurrent)))
        assertFalse(SignerPolicy.accepts("x".repeat(64), listOf(fakeCurrent)))
    }

    @Test
    fun exactSingleCurrentSignerOnly() {
        assertTrue(SignerPolicy.accepts(pin, listOf(fakeCurrent)))
        assertFalse(SignerPolicy.accepts(pin, listOf(fakeDifferent)))
        assertFalse(SignerPolicy.accepts(pin, emptyList()))
        assertFalse(SignerPolicy.accepts(pin, listOf(byteArrayOf())))
        assertFalse(SignerPolicy.accepts(pin, listOf(fakeCurrent, fakeDifferent)))
    }
}
