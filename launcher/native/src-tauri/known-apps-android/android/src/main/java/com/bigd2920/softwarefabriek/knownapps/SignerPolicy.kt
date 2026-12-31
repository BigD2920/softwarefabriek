package com.bigd2920.softwarefabriek.knownapps

import java.security.MessageDigest

internal object SignerPolicy {
    // The expected hash is a build-time trust anchor, not a TOFU observation.
    // Accept exactly one CURRENT signer, not a historical rotated certificate.
    fun accepts(expectedSha256: String?, currentSigners: List<ByteArray>): Boolean {
        if (expectedSha256 == null || !expectedSha256.matches(Regex("[0-9a-fA-F]{64}"))) {
            return false
        }
        if (currentSigners.size != 1 || currentSigners[0].isEmpty()) return false
        val expected = ByteArray(32) { index ->
            expectedSha256.substring(index * 2, index * 2 + 2).toInt(16).toByte()
        }
        val actual = MessageDigest.getInstance("SHA-256").digest(currentSigners[0])
        return MessageDigest.isEqual(expected, actual)
    }
}
