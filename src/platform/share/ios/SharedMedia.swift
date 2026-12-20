import AVFoundation
import ImageIO
import UIKit
import UniformTypeIdentifiers

struct SharedMedia: Identifiable {
    let file: URL
    let preview: UIImage
    let isVideo: Bool
    var alt = ""
    var id: URL { file }

    func preparedFile() async throws -> URL {
        guard isVideo else { return file }
        let output = file.deletingLastPathComponent().appendingPathComponent(UUID().uuidString + ".mp4")
        guard let export = AVAssetExportSession(asset: AVURLAsset(url: file), presetName: AVAssetExportPreset640x480) else {
            throw ShareError("Sunlit couldn’t prepare this video.")
        }
        if #available(iOS 18, *) {
            try await export.export(to: output, as: .mp4)
        } else {
            export.outputURL = output
            export.outputFileType = .mp4
            await withTaskCancellationHandler {
                await export.export()
            } onCancel: {
                export.cancelExport()
            }
            guard export.status == .completed else {
                throw export.error ?? ShareError("Sunlit couldn’t prepare this video.")
            }
        }
        return output
    }
}

final class MediaImport: Sendable {
    let directory = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString, isDirectory: true)
    private let unreadable = ShareError("Sunlit couldn’t open one of the shared items. Please select a photo or video and try again.")

    deinit { clear() }

    func clear() {
        try? FileManager.default.removeItem(at: directory)
    }

    func load(_ providers: [NSItemProvider]) async throws -> ([SharedMedia], String) {
        guard !providers.isEmpty else { throw unreadable }
        guard providers.count <= 10 else { throw ShareError("Share up to 10 items at a time.") }
        try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)

        var media: [SharedMedia] = []
        var caption = ""
        for provider in providers {
            try Task.checkCancellation()
            let file: URL
            if let type = provider.registeredTypeIdentifiers.compactMap({ UTType($0) })
                .first(where: { $0.conforms(to: .image) || $0.conforms(to: .movie) }) {
                file = try await copyFile(provider, type: type)
            } else if provider.hasItemConformingToTypeIdentifier(UTType.url.identifier) {
                let result = try await loadLink(provider)
                file = result.0
                caption = result.1
            } else {
                throw unreadable
            }

            if UTType(filenameExtension: file.pathExtension)?.conforms(to: .movie) == true {
                guard !media.contains(where: \.isVideo) else { throw ShareError("Share one video at a time.") }
                let generator = AVAssetImageGenerator(asset: AVURLAsset(url: file))
                generator.appliesPreferredTrackTransform = true
                generator.maximumSize = CGSize(width: 320, height: 320)
                let frame = try await generator.image(at: .zero)
                media.append(SharedMedia(file: file, preview: UIImage(cgImage: frame.image), isVideo: true))
            } else {
                defer { try? FileManager.default.removeItem(at: file) }
                media.append(try autoreleasepool { try photo(file) })
            }
        }
        return (media, caption)
    }

    private func copyFile(_ provider: NSItemProvider, type: UTType) async throws -> URL {
        try await withCheckedThrowingContinuation { continuation in
            provider.loadFileRepresentation(forTypeIdentifier: type.identifier) { url, error in
                do {
                    guard let url else { throw error ?? self.unreadable }
                    let suffix = type.conforms(to: .movie) ? (type.preferredFilenameExtension ?? "mov") : "image"
                    let copy = self.directory.appendingPathComponent(UUID().uuidString + "." + suffix)
                    try FileManager.default.copyItem(at: url, to: copy)
                    continuation.resume(returning: copy)
                } catch {
                    continuation.resume(throwing: error)
                }
            }
        }
    }

    private func loadLink(_ provider: NSItemProvider) async throws -> (URL, String) {
        let type = provider.hasItemConformingToTypeIdentifier(UTType.fileURL.identifier) ? UTType.fileURL : .url
        let item = try await provider.loadItem(forTypeIdentifier: type.identifier, options: nil)
        guard let url = item as? URL else { throw unreadable }
        if url.isFileURL, type == .fileURL {
            let access = url.startAccessingSecurityScopedResource()
            defer { if access { url.stopAccessingSecurityScopedResource() } }
            let copy = directory.appendingPathComponent(UUID().uuidString).appendingPathExtension(url.pathExtension)
            try FileManager.default.copyItem(at: url, to: copy)
            return (copy, "")
        }

        guard url.scheme == "https" else { throw ShareError("Please share a secure photo link.") }
        var image = url
        var caption = ""
        if ["glass.photo", "www.glass.photo"].contains(url.host?.lowercased()) {
            let (page, response) = try await ShareHTTP.send(URLRequest(url: url))
            (image, caption) = try ShareMarkup.glassPhoto(page, page: response.url ?? url)
        }
        let (download, response) = try await ShareHTTP.session.download(from: image)
        guard let http = response as? HTTPURLResponse, (200...299).contains(http.statusCode) else {
            throw ShareError("Sunlit couldn’t download this photo.")
        }
        return (download, caption)
    }

    private func photo(_ file: URL) throws -> SharedMedia {
        guard let source = CGImageSourceCreateWithURL(file as CFURL, nil),
              let properties = CGImageSourceCopyPropertiesAtIndex(source, 0, nil) as? [CFString: Any],
              let width = properties[kCGImagePropertyPixelWidth] as? Int,
              let height = properties[kCGImagePropertyPixelHeight] as? Int, min(width, height) > 0 else {
            throw unreadable
        }

        func thumbnail(_ size: Int) throws -> CGImage {
            let options: [CFString: Any] = [
                kCGImageSourceCreateThumbnailFromImageAlways: true,
                kCGImageSourceCreateThumbnailWithTransform: true,
                kCGImageSourceThumbnailMaxPixelSize: size
            ]
            guard let image = CGImageSourceCreateThumbnailAtIndex(source, 0, options as CFDictionary) else {
                throw unreadable
            }
            return image
        }

        let longest = max(width, height)
        let image = try thumbnail(min(longest, 4096, longest * 1800 / min(width, height)))
        let png = CGImageSourceGetType(source) as String? == UTType.png.identifier
        let type: UTType = png ? .png : .jpeg
        let output = directory.appendingPathComponent(UUID().uuidString + (png ? ".png" : ".jpg"))
        guard let destination = CGImageDestinationCreateWithURL(output as CFURL, type.identifier as CFString, 1, nil) else {
            throw unreadable
        }
        let options = [kCGImageDestinationLossyCompressionQuality: 0.7] as CFDictionary
        CGImageDestinationAddImage(destination, image, png ? nil : options)
        guard CGImageDestinationFinalize(destination) else { throw unreadable }
        return SharedMedia(file: output, preview: try UIImage(cgImage: thumbnail(320)), isVideo: false)
    }
}
