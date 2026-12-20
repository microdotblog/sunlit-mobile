import ExpoModulesCore
import Foundation
import Security

public final class SunlitLegacySessionModule: Module {
    public func definition() -> ModuleDefinition {
        Name("SunlitLegacySession")

        AsyncFunction("readToken") { () -> String? in
            try LegacySession.readToken()
        }

        AsyncFunction("keepReplacementToken") { (token: String) in
            try LegacySession.keepReplacementToken(token)
        }

        AsyncFunction("finishMigration") {
            LegacySession.finishMigration()
        }
    }
}

enum LegacySession {
    private static let migrationKey = "SunlitLegacySessionMigrated"
    private static let tokenQuery: [CFString: Any] = [
        kSecClass: kSecClassGenericPassword,
        kSecAttrService: "blog.micro.sunlit.account",
        kSecAttrAccount: "Snippets",
        kSecAttrAccessGroup: "3F9MDJ6K4E.blog.micro.sunlit"
    ]

    static func readToken() throws -> String? {
        guard !UserDefaults.standard.bool(forKey: migrationKey) else { return nil }

        var query = tokenQuery
        query[kSecReturnData] = true
        query[kSecMatchLimit] = kSecMatchLimitOne
        var result: CFTypeRef?
        let status = SecItemCopyMatching(query as CFDictionary, &result)
        if status == errSecItemNotFound {
            UserDefaults.standard.set(true, forKey: migrationKey)
            return nil
        }
        guard status == errSecSuccess, let data = result as? Data else {
            throw NSError(domain: NSOSStatusErrorDomain, code: Int(status))
        }
        return String(data: data, encoding: .utf8)
    }

    static func keepReplacementToken(_ token: String) throws {
        guard !UserDefaults.standard.bool(forKey: migrationKey) else { return }
        let attributes = [kSecValueData: Data(token.utf8)]
        let status = SecItemUpdate(tokenQuery as CFDictionary, attributes as CFDictionary)
        if status != errSecSuccess {
            throw NSError(domain: NSOSStatusErrorDomain, code: Int(status))
        }
    }

    static func finishMigration() {
        UserDefaults.standard.set(true, forKey: migrationKey)
        SecItemDelete(tokenQuery as CFDictionary)
    }
}
