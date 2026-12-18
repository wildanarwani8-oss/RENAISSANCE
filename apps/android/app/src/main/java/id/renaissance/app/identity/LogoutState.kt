package id.renaissance.app.identity

/**
 * Local-first logout lifecycle. This model never calls a provider or network.
 * Server revocation is considered successful only after explicit confirmation.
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
    val startedAtEpochMillis: Long? = null,
    val lastAttemptAtEpochMillis: Long? = null,
) {
    fun signOutLocally(nowEpochMillis: Long): LogoutState {
        require(nowEpochMillis > 0)
        return copy(
            status = LogoutStatus.REVOCATION_PENDING,
            startedAtEpochMillis = nowEpochMillis,
            lastAttemptAtEpochMillis = null,
        )
    }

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
        val started = startedAtEpochMillis ?: return false
        if (status != LogoutStatus.REVOCATION_PENDING && status != LogoutStatus.REVOCATION_FAILED) return false
        return nowEpochMillis >= started && nowEpochMillis - started <= MAX_PENDING_REVOCATION_MILLIS
    }

    companion object {
        const val MAX_PENDING_REVOCATION_MILLIS = 24L * 60L * 60L * 1000L
    }
}
