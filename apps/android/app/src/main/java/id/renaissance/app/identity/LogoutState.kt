package id.renaissance.app.identity

/**
 * Local-first logout lifecycle. Local sign-out is immediate and independent
 * from server revocation. This model never calls a provider or network.
 */
enum class LogoutStatus {
    SIGNED_IN,
    LOCAL_SIGNED_OUT,
    REVOCATION_PENDING,
    SERVER_REVOKED,
    REVOCATION_FAILED,
}

data class LogoutState(
    val status: LogoutStatus = LogoutStatus.SIGNED_IN,
    val localSignedOutAtEpochMillis: Long? = null,
    val revocationRequestedAtEpochMillis: Long? = null,
    val lastAttemptAtEpochMillis: Long? = null,
) {
    fun signOutLocally(nowEpochMillis: Long): LogoutState {
        require(nowEpochMillis > 0)
        if (status != LogoutStatus.SIGNED_IN) return this
        return copy(
            status = LogoutStatus.LOCAL_SIGNED_OUT,
            localSignedOutAtEpochMillis = nowEpochMillis,
            revocationRequestedAtEpochMillis = null,
            lastAttemptAtEpochMillis = null,
        )
    }

    /** Queues a future server-revocation attempt; it does not perform a request. */
    fun queueServerRevocation(nowEpochMillis: Long): LogoutState {
        require(nowEpochMillis > 0)
        check(status == LogoutStatus.LOCAL_SIGNED_OUT || status == LogoutStatus.REVOCATION_FAILED)
        val firstRequestedAt = revocationRequestedAtEpochMillis ?: nowEpochMillis
        check(nowEpochMillis >= firstRequestedAt)
        check(nowEpochMillis - firstRequestedAt <= MAX_PENDING_REVOCATION_MILLIS)
        return copy(
            status = LogoutStatus.REVOCATION_PENDING,
            revocationRequestedAtEpochMillis = firstRequestedAt,
            lastAttemptAtEpochMillis = nowEpochMillis,
        )
    }

    /** Call only after an authoritative server response confirms revocation. */
    fun confirmServerRevocation(): LogoutState {
        check(status == LogoutStatus.REVOCATION_PENDING || status == LogoutStatus.REVOCATION_FAILED)
        return copy(status = LogoutStatus.SERVER_REVOKED)
    }

    fun markRevocationFailed(nowEpochMillis: Long): LogoutState {
        require(nowEpochMillis > 0)
        check(status == LogoutStatus.REVOCATION_PENDING)
        return copy(status = LogoutStatus.REVOCATION_FAILED, lastAttemptAtEpochMillis = nowEpochMillis)
    }

    fun mayRetryInForeground(nowEpochMillis: Long): Boolean {
        val requestedAt = revocationRequestedAtEpochMillis ?: return false
        if (status != LogoutStatus.REVOCATION_PENDING && status != LogoutStatus.REVOCATION_FAILED) return false
        return nowEpochMillis >= requestedAt &&
            nowEpochMillis - requestedAt <= MAX_PENDING_REVOCATION_MILLIS
    }

    companion object {
        const val MAX_PENDING_REVOCATION_MILLIS = 24L * 60L * 60L * 1000L
    }
}
