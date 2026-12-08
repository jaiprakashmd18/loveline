import ImageIO
import SwiftUI
import UIKit
import WidgetKit

private struct WidgetPost: Decodable {
    let chat: UUID
    let hasPost: Bool
    let note: String?
    let photo: URL?
}

private struct PartnerEntry: TimelineEntry {
    let date = Date()
    var title = "Your person, closer."
    var photo: UIImage?
    var chat: UUID?
    var preview = false

    var destination: URL? {
        let chatPath = chat.map { "/\($0.uuidString.lowercased())/space?source=widget" } ?? "?source=widget"
        return URL(string: "com.jaiprakash.ghostline://chat\(chatPath)")
    }
}

private struct PartnerProvider: TimelineProvider {
    func placeholder(in context: Context) -> PartnerEntry { PartnerEntry() }

    func getSnapshot(in context: Context, completion: @escaping (PartnerEntry) -> Void) {
        completion(PartnerEntry(title: "Thinking of you 💚"))
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<PartnerEntry>) -> Void) {
        Task {
            let entry = await fetchEntry()
            completion(Timeline(entries: [entry], policy: .after(Date().addingTimeInterval(30 * 60))))
        }
    }

    private func fetchEntry() async -> PartnerEntry {
        guard let file = FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: "group.com.jaiprakash.ghostline.widget")?
            .appendingPathComponent("widget-token"),
              let token = try? String(contentsOf: file, encoding: .utf8),
              let endpoint = URL(string: "https://www.loveline.space/api/widget") else {
            return PartnerEntry(title: "Connect in Our Space")
        }

        let config = URLSessionConfiguration.ephemeral
        config.timeoutIntervalForRequest = 8
        config.timeoutIntervalForResource = 12
        let session = URLSession(configuration: config)
        defer { session.finishTasksAndInvalidate() }
        var request = URLRequest(url: endpoint, cachePolicy: .reloadIgnoringLocalCacheData)
        request.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
        do {
            let (bytes, response) = try await session.data(for: request)
            let status = (response as? HTTPURLResponse)?.statusCode
            if status == 401 { return PartnerEntry(title: "Reconnect in Our Space") }
            guard status == 200 else { return PartnerEntry(title: "Open Loveline to check in") }
            let post = try JSONDecoder().decode(WidgetPost.self, from: bytes)
            var entry = PartnerEntry(title: post.hasPost ? "New from your partner" : "Waiting for a little hello", chat: post.chat)
            if let note = post.note {
                entry.title = note
                entry.preview = true
            }
            if let url = post.photo, url.scheme == "https",
               let (bytes, response) = try? await session.data(from: url),
               (response as? HTTPURLResponse)?.statusCode == 200, bytes.count <= 3_000_000,
               let source = CGImageSourceCreateWithData(bytes as CFData, nil),
               let image = CGImageSourceCreateThumbnailAtIndex(source, 0, [
                   kCGImageSourceCreateThumbnailFromImageAlways: true,
                   kCGImageSourceCreateThumbnailWithTransform: true,
                   kCGImageSourceThumbnailMaxPixelSize: 680
               ] as CFDictionary) {
                entry.photo = UIImage(cgImage: image)
                entry.preview = true
            }
            return entry
        } catch {
            return PartnerEntry(title: "Open Loveline to check in")
        }
    }
}

private struct PartnerView: View {
    let entry: PartnerEntry

    private var background: some View {
        LinearGradient(colors: [Color(red: 0.04, green: 0.09, blue: 0.07), Color(red: 0.12, green: 0.24, blue: 0.18)],
                       startPoint: .bottomLeading, endPoint: .topTrailing)
    }

    private var card: some View {
        ZStack(alignment: .bottomLeading) {
            if let photo = entry.photo {
                GeometryReader { proxy in
                    Image(uiImage: photo).resizable().scaledToFill()
                        .frame(width: proxy.size.width, height: proxy.size.height).clipped()
                }
                LinearGradient(colors: [.black.opacity(0.7), .clear], startPoint: .bottom, endPoint: .center)
                Label("From your partner", systemImage: "heart.fill").font(.caption.bold()).padding(8)
            } else {
                VStack(alignment: .leading, spacing: 8) {
                    Label("Loveline", systemImage: "heart.fill").font(.caption.bold()).foregroundStyle(.mint)
                    Spacer(minLength: 2)
                    Text(entry.title).font(.headline).lineLimit(5).minimumScaleFactor(0.7)
                }
                .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
            }
        }
        .foregroundStyle(.white)
        .privacySensitive(entry.preview)
        .widgetURL(entry.destination)
    }

    var body: some View {
        if #available(iOSApplicationExtension 17.0, *) {
            card.containerBackground(for: .widget) { background }
        } else {
            card.padding(14).background(background)
        }
    }
}

@main
struct LovelinePartnerWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "LovelinePartner", provider: PartnerProvider()) { entry in
            PartnerView(entry: entry)
        }
        .configurationDisplayName("Partner Widget")
        .description("A little note or shared photo from your person.")
        .supportedFamilies([.systemSmall, .systemMedium])
    }
}
