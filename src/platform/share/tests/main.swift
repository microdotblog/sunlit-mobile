import Foundation

let config: [String: Any] = ["destination": [
    ["uid": "https://photos.example/", "name": "Photos"],
    ["uid": "https://main.example/", "name": "Main", "microblog-default": true]
]]
let saved = Data(#"[{"id":"a","kind":"micropub","name":"Other","is_wordpress":false}]"#.utf8)
let external = try JSONDecoder().decode([Blog.External].self, from: saved)
let (_, defaultID) = try Blog.choices(config: config, external: external, preferred: nil)
let (_, externalID) = try Blog.choices(config: config, external: external, preferred: "external:a")
let (_, missingID) = try Blog.choices(config: config, external: external, preferred: "external:removed")
precondition(defaultID == "https://main.example/")
precondition(externalID == "external:a")
precondition(missingID == nil)

let publisher = Micropub(url: Micropub.endpoint, media: "", token: "", destination: defaultID)
let attachments = [
    Attachment(url: "https://photos.example/1.jpg", alt: "", isVideo: false),
    Attachment(url: "https://photos.example/2.jpg", alt: "Fog & hills", isVideo: false),
    Attachment(url: "https://photos.example/3.mp4", alt: "Sunrise", isVideo: true)
]
let body = publisher.postBody("One + two & 三", attachments: attachments)
let encoded = String(decoding: body, as: UTF8.self)
var parts = URLComponents()
parts.percentEncodedQuery = encoded.replacingOccurrences(of: "+", with: " ")
func values(_ name: String) -> [String] {
    (parts.queryItems ?? []).filter { $0.name == name }.compactMap(\.value)
}
precondition(values("content") == ["One + two & 三"])
precondition(values("mp-destination") == ["https://main.example/"])
precondition(values("photo[]") == [attachments[0].url, attachments[1].url])
precondition(values("mp-photo-alt[]") == ["", "Fog & hills"])
precondition(values("video[]") == [attachments[2].url])
precondition(values("mp-video-alt[]") == ["Sunrise"])

let directory = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
defer { try? FileManager.default.removeItem(at: directory) }
let file = directory.appendingPathComponent("photo.jpg")
let upload = directory.appendingPathComponent("multipart")
let bytes = Data(repeating: 0xff, count: 300_000)
try bytes.write(to: file)
try publisher.multipart(file, boundary: "test", body: upload)
let multipart = try Data(contentsOf: upload)
precondition(multipart.range(of: Data("name=\"mp-destination\"\r\n\r\nhttps://main.example/".utf8)) != nil)
precondition(multipart.range(of: bytes) != nil)
precondition(multipart.suffix(12) == Data("\r\n--test--\r\n".utf8))

let page = #"<img src="/a.jpg"><img src="/b.jpg"><p class="photo-description">Fog <em>over</em> the bay &amp; hills</p>"#
let (url, caption) = try ShareMarkup.glassPhoto(Data(page.utf8), page: URL(string: "https://glass.photo/photo/abc")!)
precondition(url.absoluteString == "https://glass.photo/a.jpg")
precondition(caption == "Fog over the bay & hills")
print("Sunlit share extension checks passed.")
