package id.renaissance.app

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertThrows
import org.junit.Test

class LocalAccountStorageNamespaceTest {
    @Test fun anonymousNamespacePreservesLegacyLocalDrafts() {
        assertEquals(
            "ainun_local_drafts",
            LocalAccountStorageNamespace.preferencesName("ainun_local_drafts", "anonymous")
        )
    }

    @Test fun differentAccountsReceiveDifferentNamespaces() {
        val first = LocalAccountStorageNamespace.preferencesName("ainun_local_drafts", "principal-A")
        val second = LocalAccountStorageNamespace.preferencesName("ainun_local_drafts", "principal-B")
        assertNotEquals(first, second)
        assertEquals("ainun_local_drafts.account.".length + 64, first.length)
    }

    @Test fun sameAccountGetsStableNamespace() {
        val first = LocalAccountStorageNamespace.preferencesName("drafts", "principal-A")
        val second = LocalAccountStorageNamespace.preferencesName("drafts", "principal-A")
        assertEquals(first, second)
    }

    @Test fun differentStorageBasesRemainSeparated() {
        val first = LocalAccountStorageNamespace.preferencesName("drafts", "principal-A")
        val second = LocalAccountStorageNamespace.preferencesName("profile", "principal-A")
        assertNotEquals(first, second)
    }

    @Test fun rawAccountIdentifierIsNotIncludedInNamespace() {
        val namespace = LocalAccountStorageNamespace.preferencesName("drafts", "private-principal-123")
        assertEquals(false, namespace.contains("private-principal-123"))
    }

    @Test fun blankScopeIsRejected() {
        assertThrows(IllegalArgumentException::class.java) {
            LocalAccountStorageNamespace.preferencesName("drafts", " ")
        }
    }
}
