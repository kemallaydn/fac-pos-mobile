package com.facposmobile.recovery

import java.net.URI
import java.security.MessageDigest
import java.util.Locale
import java.util.UUID

/** Canonical scope conversion, not an authorization or device-attestation service. */
internal object SaleRecoveryScopeFactory {
    internal fun uuid(value: String): UUID {
        val parsed = UUID.fromString(value)
        require(parsed.toString() == value)
        return parsed
    }

    internal fun originHash(origin: String): String {
        val uri = URI(origin)
        val host = requireNotNull(uri.host)
        require(uri.scheme == "https" && host == host.lowercase(Locale.ROOT) &&
            uri.rawUserInfo == null && uri.rawPath.isNullOrEmpty() &&
            uri.rawQuery == null && uri.rawFragment == null &&
            (uri.port == -1 || uri.port in 1..65535 && uri.port != 443))
        require(origin == "https://" + host + (if (uri.port == -1) "" else ":" + uri.port))
        return MessageDigest.getInstance("SHA-256").digest(origin.toByteArray(Charsets.UTF_8))
            .joinToString("") { "%02x".format(it.toInt() and 0xff) }
    }

    fun from(origin: String, actor: String, merchant: String, store: String,
                      terminal: String): LocalSaleRecoveryJournal.Scope {
        return LocalSaleRecoveryJournal.Scope(originHash(origin), uuid(actor), uuid(merchant), uuid(store), uuid(terminal))
    }
}
