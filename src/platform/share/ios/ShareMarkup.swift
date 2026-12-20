import Foundation
import libxml2

struct ShareMarkup {
    let document: xmlDocPtr

    static func read<T>(_ data: Data, html: Bool = false, parse: (ShareMarkup) throws -> T) throws -> T {
        let doc = data.withUnsafeBytes { buffer -> xmlDocPtr? in
            let bytes = buffer.bindMemory(to: CChar.self).baseAddress
            let options = XML_PARSE_NONET.rawValue | XML_PARSE_NOERROR.rawValue | XML_PARSE_NOWARNING.rawValue
            if html {
                return htmlReadMemory(bytes, Int32(buffer.count), nil, "UTF-8", Int32(options))
            }
            return xmlReadMemory(bytes, Int32(buffer.count), nil, nil, Int32(options))
        }
        guard let doc else { throw ShareError("Sunlit couldn’t read the response from this site.") }
        defer { xmlFreeDoc(doc) }
        return try parse(ShareMarkup(document: doc))
    }

    func text(_ path: String) -> String? {
        guard let context = xmlXPathNewContext(document) else { return nil }
        defer { xmlXPathFreeContext(context) }
        guard let result = xmlXPathEvalExpression(path, context) else { return nil }
        defer { xmlXPathFreeObject(result) }
        guard let value = xmlXPathCastToString(result) else { return nil }
        defer { xmlFree(value) }
        let string = String(cString: value).trimmingCharacters(in: .whitespacesAndNewlines)
        return string.isEmpty ? nil : string
    }

    static func glassPhoto(_ data: Data, page: URL) throws -> (URL, String) {
        try read(data, html: true) { doc in
            guard let source = doc.text("(//img[@src])[1]/@src"),
                  let url = URL(string: source, relativeTo: page)?.absoluteURL, url.scheme == "https" else {
                throw ShareError("Could not find a photo on that Glass page.")
            }
            let caption = doc.text("(//p[contains(@class,'description')])[last()]") ?? ""
            return (url, caption.split(whereSeparator: \.isWhitespace).joined(separator: " "))
        }
    }
}

extension String {
    var escapedXML: String {
        replacingOccurrences(of: "&", with: "&amp;")
            .replacingOccurrences(of: "<", with: "&lt;")
            .replacingOccurrences(of: ">", with: "&gt;")
            .replacingOccurrences(of: "\"", with: "&quot;")
    }
}
