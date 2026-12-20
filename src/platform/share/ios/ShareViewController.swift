import SwiftUI
import UIKit

final class ShareViewController: UIViewController {
    override func viewDidLoad() {
        super.viewDidLoad()
        guard let context = extensionContext else { return }
        let providers = context.inputItems.compactMap { $0 as? NSExtensionItem }.flatMap { $0.attachments ?? [] }
        let composer = ShareComposer(providers: providers) { [weak context] posted in
            if posted {
                context?.completeRequest(returningItems: nil)
            } else {
                context?.cancelRequest(withError: CocoaError(.userCancelled))
            }
        }
        let host = UIHostingController(rootView: composer)
        addChild(host)
        host.view.frame = view.bounds
        host.view.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        view.addSubview(host.view)
        host.didMove(toParent: self)
    }
}

private struct ShareComposer: View {
    let providers: [NSItemProvider]
    let finish: (Bool) -> Void

    @State private var importer = MediaImport()
    @State private var session = ""
    @State private var blogs: [Blog] = []
    @State private var selectedID: String?
    @State private var caption = ""
    @State private var media: [SharedMedia] = []
    @State private var uploads: [URL: String] = [:]
    @State private var uploadBlog: String?
    @State private var progress: String? = "Preparing…"
    @State private var error: Error?
    @State private var postFailed = false
    @State private var operation: Task<Void, Never>?
    @State private var publishing = false

    private var blog: Blog? { blogs.first { $0.id == selectedID } }
    private var unsupportedVideo: Bool {
        blog?.external?.kind == "xmlrpc" && media.contains(where: \.isVideo)
    }

    var body: some View {
        NavigationStack {
            Group {
                if let progress {
                    ProgressView(progress)
                } else if media.isEmpty {
                    VStack(spacing: 18) {
                        Text(error?.localizedDescription ?? "Please share a photo or video.").multilineTextAlignment(.center)
                        if (error as? ShareError)?.retryable != false {
                            Button("Try Again", action: prepare)
                        }
                    }
                    .padding()
                } else {
                    editor
                }
            }
            .navigationTitle("Sunlit")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Cancel") {
                        operation?.cancel()
                        importer.clear()
                        finish(false)
                    }
                    .disabled(publishing)
                }
                ToolbarItem(placement: .confirmationAction) {
                    Button("Post", action: post)
                        .disabled(progress != nil || blog == nil || media.isEmpty || unsupportedVideo)
                }
            }
        }
        .alert("Couldn’t post", isPresented: $postFailed) {
            Button("OK", role: .cancel) {}
        } message: {
            Text(error?.localizedDescription ?? "Please try again.")
        }
        .interactiveDismissDisabled(publishing)
        .onAppear { if operation == nil { prepare() } }
        .onDisappear { operation?.cancel() }
    }

    private var editor: some View {
        List {
            Section {
                Picker("Post to", selection: $selectedID) {
                    if selectedID == nil { Text("Choose a blog").tag(String?.none) }
                    ForEach(blogs) { Text($0.name).tag(Optional($0.id)) }
                }
                TextField("Say something about these photos…", text: $caption, axis: .vertical)
                    .lineLimit(3...10)
            }
            Section {
                ForEach($media) { $item in
                    HStack(spacing: 14) {
                        Image(uiImage: item.preview)
                            .resizable().scaledToFill()
                            .frame(width: 76, height: 76)
                            .clipShape(RoundedRectangle(cornerRadius: 8))
                            .overlay {
                                if item.isVideo {
                                    Image(systemName: "play.circle.fill").foregroundStyle(.white).shadow(radius: 3)
                                }
                            }
                            .accessibilityLabel(item.isVideo ? "Video" : "Photo")
                        TextField("Add alt text", text: $item.alt, axis: .vertical)
                    }
                    .deleteDisabled(media.count == 1)
                }
                .onDelete { media.remove(atOffsets: $0) }
                .onMove { media.move(fromOffsets: $0, toOffset: $1) }
            } header: {
                if media.count > 1 {
                    HStack {
                        Text("\(media.count) items")
                        Spacer()
                        EditButton()
                    }
                }
            } footer: {
                if unsupportedVideo {
                    Text("This blog can’t receive videos. Choose another blog or remove the video.")
                }
            }
        }
        .scrollDismissesKeyboard(.interactively)
    }

    private func prepare() {
        progress = "Preparing…"
        error = nil
        operation = Task { @MainActor in
            defer { progress = nil }
            do {
                let token = try SunlitKeychain.token()
                session = token
                async let destinations = Blog.load(token: token)
                let imported = try await importer.load(providers)
                (blogs, selectedID) = try await destinations
                (media, caption) = imported
            } catch {
                importer.clear()
                self.error = error
            }
        }
    }

    private func post() {
        guard let blog, progress == nil, !media.isEmpty, !unsupportedVideo else { return }
        if uploadBlog != blog.id {
            uploads.removeAll()
            uploadBlog = blog.id
        }
        progress = "Preparing…"
        error = nil
        operation = Task { @MainActor in
            do {
                guard try SunlitKeychain.token() == session else { throw ShareError.signedOut }
                let publisher = try await blog.publisher(token: session)
                var attachments: [Attachment] = []
                for (index, item) in media.enumerated() {
                    try Task.checkCancellation()
                    if uploads[item.id] == nil {
                        progress = "Uploading \(index + 1) of \(media.count)…"
                        let file = try await item.preparedFile()
                        defer { if item.isVideo { try? FileManager.default.removeItem(at: file) } }
                        guard try SunlitKeychain.token() == session else { throw ShareError.signedOut }
                        uploads[item.id] = try await publisher.upload(file)
                    }
                    guard let url = uploads[item.id] else { throw URLError(.badServerResponse) }
                    attachments.append(Attachment(url: url, alt: item.alt.trimmingCharacters(in: .whitespacesAndNewlines),
                                                  isVideo: item.isVideo))
                }
                try Task.checkCancellation()
                guard try SunlitKeychain.token() == session else { throw ShareError.signedOut }
                publishing = true
                progress = "Publishing…"
                try await publisher.publish(caption.trimmingCharacters(in: .whitespacesAndNewlines), attachments: attachments)
                importer.clear()
                finish(true)
            } catch {
                self.error = error
                publishing = false
                progress = nil
                postFailed = !Task.isCancelled
            }
        }
    }
}
