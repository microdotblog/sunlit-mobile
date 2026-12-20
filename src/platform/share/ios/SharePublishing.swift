import Foundation
import Security

struct ShareError: LocalizedError {
    let errorDescription: String?
    let retryable: Bool

    init(_ message: String, retryable: Bool = true) {
        self.errorDescription = message
        self.retryable = retryable
    }

    static let signedOut = ShareError("Open Sunlit to sign in, then share again.", retryable: false)
    static let reconnect = ShareError("Open Sunlit to reconnect this blog, then share again.", retryable: false)
}

enum SunlitKeychain {
    static func read<T: Decodable>(_ key: String) throws -> T? {
        let encoded = Data(key.utf8)
        let query: [CFString: Any] = [
            kSecClass: kSecClassGenericPassword,
            kSecAttrService: "app:no-auth",
            kSecAttrGeneric: encoded,
            kSecAttrAccount: encoded,
            kSecMatchLimit: kSecMatchLimitOne,
            kSecReturnData: true
        ]
        var item: CFTypeRef?
        let status = SecItemCopyMatching(query as CFDictionary, &item)
        if status == errSecItemNotFound { return nil }
        guard status == errSecSuccess, let data = item as? Data else {
            throw ShareError("Couldn’t access your account. Unlock your device and open Sunlit.")
        }
        return try JSONDecoder().decode(T.self, from: data)
    }

    static func token() throws -> String {
        struct Session: Decodable { let user_token: String? }
        let session: Session? = try read("Tokens")
        guard let token = session?.user_token, !token.isEmpty else { throw ShareError.signedOut }
        return token
    }
}

struct Blog: Identifiable {
    struct External: Decodable {
        let id: String
        let name: String
        let kind: String
        let micropub_endpoint: String?
        let media_endpoint: String?
        let xmlrpc_endpoint: String?
        let blog_id: String?
        let username: String?
        let is_wordpress: Bool
    }

    let id: String
    let name: String
    let mediaEndpoint: String?
    let external: External?

    static func load(token: String) async throws -> ([Blog], String?) {
        struct Preferences: Decodable { let destination_uid: String? }
        let preferences: Preferences? = try SunlitKeychain.read("PublishingPreferences")
        let external: [External] = try SunlitKeychain.read("ExternalBlogs") ?? []
        let config = try await Micropub.config(endpoint: Micropub.endpoint, token: token)
        return try choices(config: config, external: external, preferred: preferences?.destination_uid)
    }

    static func choices(config: [String: Any], external: [External], preferred: String?) throws -> ([Blog], String?) {
        let destinations = config["destination"] as? [[String: Any]] ?? []
        var blogs = destinations.compactMap { item -> Blog? in
            guard let uid = item["uid"] as? String, !uid.isEmpty else { return nil }
            return Blog(id: uid, name: item["name"] as? String ?? uid,
                        mediaEndpoint: config["media-endpoint"] as? String, external: nil)
        }
        blogs += external.map { Blog(id: "external:\($0.id)", name: $0.name, mediaEndpoint: $0.media_endpoint, external: $0) }
        guard !blogs.isEmpty else { throw ShareError("Open Sunlit and add a blog before posting.") }

        let defaultID = destinations.first { $0["microblog-default"] as? Bool == true }?["uid"] as? String
        let selected = preferred ?? defaultID ?? blogs.first?.id
        return (blogs, blogs.first { $0.id == selected }?.id)
    }

    func publisher(token: String) async throws -> any Publisher {
        guard let external else {
            return Micropub(url: Micropub.endpoint, media: mediaEndpoint ?? "\(Micropub.endpoint)/media",
                            token: token, destination: id)
        }

        let secret: [String: String]? = try SunlitKeychain.read("ExternalBlogSecret-\(external.id)")
        if external.kind == "micropub", let endpoint = external.micropub_endpoint, let auth = secret?["token"], !auth.isEmpty {
            var media = mediaEndpoint
            if media == nil {
                media = try await Micropub.config(endpoint: endpoint, token: auth)["media-endpoint"] as? String
            }
            guard let media else { throw ShareError("This blog does not accept photo uploads.") }
            return Micropub(url: endpoint, media: media, token: auth, destination: nil)
        }
        if external.kind == "xmlrpc", let endpoint = external.xmlrpc_endpoint, let username = external.username,
           let password = secret?["password"], let blogID = external.blog_id {
            return XMLRPC(url: endpoint, blogID: blogID, username: username, password: password, wordpress: external.is_wordpress)
        }
        throw ShareError.reconnect
    }
}

protocol Publisher {
    func upload(_ file: URL) async throws -> String
    func publish(_ caption: String, attachments: [Attachment]) async throws
}

struct Attachment {
    let url: String
    let alt: String
    let isVideo: Bool
}

enum ShareHTTP {
    static let session: URLSession = {
        let config = URLSessionConfiguration.ephemeral
        config.httpShouldSetCookies = false
        let version = Bundle.main.infoDictionary?["CFBundleShortVersionString"] as? String ?? ""
        config.httpAdditionalHeaders = ["User-Agent": "Sunlit/\(version) (iOS; https://sunlit.io/)"]
        return URLSession(configuration: config, delegate: Redirects(), delegateQueue: nil)
    }()

    private final class Redirects: NSObject, URLSessionTaskDelegate {
        func urlSession(_ session: URLSession, task: URLSessionTask, willPerformHTTPRedirection response: HTTPURLResponse,
                        newRequest request: URLRequest, completionHandler: @escaping (URLRequest?) -> Void) {
            let original = task.originalRequest
            let isPublic = original?.httpMethod == "GET" && original?.value(forHTTPHeaderField: "Authorization") == nil
            completionHandler(isPublic && request.url?.scheme == "https" ? request : nil)
        }
    }

    static func request(_ address: String, token: String? = nil, type: String? = nil) throws -> URLRequest {
        guard let url = URL(string: address), url.scheme == "https", url.host != nil else {
            throw ShareError("Sunlit requires a secure publishing address.")
        }
        var request = URLRequest(url: url)
        if let token {
            request.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
            request.setValue("application/json", forHTTPHeaderField: "Accept")
        }
        if let type {
            request.httpMethod = "POST"
            request.setValue(type, forHTTPHeaderField: "Content-Type")
        }
        return request
    }

    static func send(_ request: URLRequest, file: URL? = nil) async throws -> (Data, HTTPURLResponse) {
        try Task.checkCancellation()
        let response: URLResponse
        let data: Data
        if let file {
            (data, response) = try await session.upload(for: request, fromFile: file)
        } else {
            (data, response) = try await session.data(for: request)
        }
        guard let http = response as? HTTPURLResponse else { throw URLError(.badServerResponse) }
        if [401, 403].contains(http.statusCode) {
            throw request.url?.host == "micro.blog" ? ShareError.signedOut : ShareError.reconnect
        }
        guard (200...299).contains(http.statusCode) else {
            throw ShareError("The blog returned an error (\(http.statusCode)). Please try again.")
        }
        return (data, http)
    }
}

struct Micropub: Publisher {
    static let endpoint = "https://micro.blog/micropub"
    let url: String
    let media: String
    let token: String
    let destination: String?

    static func config(endpoint: String, token: String) async throws -> [String: Any] {
        guard var parts = URLComponents(string: endpoint) else { throw ShareError.reconnect }
        parts.queryItems = (parts.queryItems ?? []) + [URLQueryItem(name: "q", value: "config")]
        let request = try ShareHTTP.request(parts.string ?? "", token: token)
        let (data, _) = try await ShareHTTP.send(request)
        return try JSONSerialization.jsonObject(with: data) as? [String: Any] ?? [:]
    }

    func upload(_ file: URL) async throws -> String {
        let boundary = UUID().uuidString
        let request = try ShareHTTP.request(media, token: token, type: "multipart/form-data; boundary=\(boundary)")
        let body = file.deletingLastPathComponent().appendingPathComponent(boundary)
        defer { try? FileManager.default.removeItem(at: body) }
        try multipart(file, boundary: boundary, body: body)
        let (data, response) = try await ShareHTTP.send(request, file: body)
        let json = try? JSONSerialization.jsonObject(with: data) as? [String: Any]
        guard let url = json?["url"] as? String ?? response.value(forHTTPHeaderField: "Location"), !url.isEmpty else {
            throw ShareError("The blog didn’t return a URL for the upload.")
        }
        return url
    }

    func multipart(_ file: URL, boundary: String, body: URL) throws {
        let type = file.pathExtension == "mp4" ? "video/mp4" : (file.pathExtension == "png" ? "image/png" : "image/jpeg")
        var header = ""
        if let destination {
            header = "--\(boundary)\r\nContent-Disposition: form-data; name=\"mp-destination\"\r\n\r\n\(destination)\r\n"
        }
        header += "--\(boundary)\r\nContent-Disposition: form-data; name=\"file\"; filename=\"\(file.lastPathComponent)\"\r\nContent-Type: \(type)\r\n\r\n"
        try Data(header.utf8).write(to: body)
        let output = try FileHandle(forWritingTo: body)
        defer { try? output.close() }
        try output.seekToEnd()
        let input = try FileHandle(forReadingFrom: file)
        defer { try? input.close() }
        while let chunk = try input.read(upToCount: 256 * 1024) {
            try Task.checkCancellation()
            try output.write(contentsOf: chunk)
        }
        try output.write(contentsOf: Data("\r\n--\(boundary)--\r\n".utf8))
    }

    func postBody(_ caption: String, attachments: [Attachment]) -> Data {
        var fields = [("h", "entry"), ("content", caption), ("post-status", "published")]
        if let destination { fields.append(("mp-destination", destination)) }
        for item in attachments {
            let kind = item.isVideo ? "video" : "photo"
            fields.append(("\(kind)[]", item.url))
            fields.append(("mp-\(kind)-alt[]", item.alt))
        }
        var parts = URLComponents()
        parts.queryItems = fields.map { URLQueryItem(name: $0, value: $1) }
        let form = parts.percentEncodedQuery?.replacingOccurrences(of: "+", with: "%2B") ?? ""
        return Data(form.utf8)
    }

    func publish(_ caption: String, attachments: [Attachment]) async throws {
        var request = try ShareHTTP.request(url, token: token, type: "application/x-www-form-urlencoded")
        request.httpBody = postBody(caption, attachments: attachments)
        _ = try await ShareHTTP.send(request)
    }
}

struct XMLRPC: Publisher {
    let url: String
    let blogID: String
    let username: String
    let password: String
    let wordpress: Bool

    func call(_ method: String, fields: [(String, String)], bits: Data? = nil, publish: Bool = false) async throws -> String? {
        var request = try ShareHTTP.request(url, type: "text/xml")
        let credentials = [blogID, username, password].map {
            "<param><value><string>\($0.escapedXML)</string></value></param>"
        }.joined()
        var members = fields.map {
            "<member><name>\($0)</name><value><string>\($1.escapedXML)</string></value></member>"
        }.joined()
        if let bits {
            members += "<member><name>bits</name><value><base64>\(bits.base64EncodedString())</base64></value></member>"
        }
        let flag = publish ? "<param><value><boolean>1</boolean></value></param>" : ""
        let body = """
        <?xml version="1.0"?>
        <methodCall><methodName>\(method)</methodName><params>\(credentials)
        <param><value><struct>\(members)</struct></value></param>\(flag)</params></methodCall>
        """
        request.httpBody = Data(body.utf8)
        let (data, _) = try await ShareHTTP.send(request)
        return try ShareMarkup.read(data) { doc in
            guard doc.text("/methodResponse/params/param/value") != nil else {
                throw ShareError(doc.text("//fault//member[name='faultString']/value") ?? "The blog refused the request.")
            }
            return doc.text("//member[name='url' or name='link']/value")
        }
    }

    func upload(_ file: URL) async throws -> String {
        let type = file.pathExtension == "png" ? "image/png" : "image/jpeg"
        let fields = [("name", file.lastPathComponent), ("type", type)]
        guard let location = try await call("metaWeblog.newMediaObject", fields: fields, bits: Data(contentsOf: file)) else {
            throw ShareError("The blog didn’t return a URL for the photo.")
        }
        return location
    }

    func publish(_ caption: String, attachments: [Attachment]) async throws {
        let images = attachments.map {
            "<img src=\"\($0.url.escapedXML)\" alt=\"\($0.alt.escapedXML)\" style=\"max-width: 100%; height: auto;\" class=\"sunlit_image\" />"
        }.joined()
        let html = caption.isEmpty ? images : "\(caption)\n\n\(images)"
        if wordpress {
            _ = try await call("wp.newPost", fields: [("post_status", "publish"), ("post_content", html)])
        } else {
            _ = try await call("metaWeblog.newPost", fields: [("description", html)], publish: true)
        }
    }
}
