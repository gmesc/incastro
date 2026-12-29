import Foundation
import Darwin
import CryptoKit

enum LocalIssue: Error {
    case invalid, missing, tooLarge, unreadable, aborted
}

private struct Manifest: Decodable {
    struct Asset: Decodable {
        let bytes: Int
        let sha256: String
    }
    let product: String
    let version: String
    let edition: String
    let assets: [String: Asset]
}

private struct Slot: Decodable {
    let folder: String
    let file: String
    let limit: Int
    let kind: String

    init(from decoder: Decoder) throws {
        var c = try decoder.unkeyedContainer()
        folder = try c.decode(String.self)
        file = try c.decode(String.self)
        let size = try c.decode(Int.self)
        guard (1...16).contains(size) else { throw LocalIssue.invalid }
        limit = size * 1024 * 1024
        kind = try c.decode(String.self)
        guard c.isAtEnd, ["Progetti","Cataloghi"].contains(folder),
              file.range(of: #"^[a-zA-Z][a-zA-Z0-9.-]*\.json$"#, options:.regularExpression) != nil,
              ["object","array","marker"].contains(kind) else { throw LocalIssue.invalid }
    }

    func accepts(_ data: Data) -> Bool {
        guard data.count <= limit else { return false }
        if kind == "marker" { return data == Data("1".utf8) }
        guard String(data:data,encoding:.utf8) != nil, let item = try? JSONSerialization.jsonObject(with: data) else { return false }
        return kind == "array" ? item is [Any] : item is [String: Any]
    }
}

private extension Data {
    var digest: String { SHA256.hash(data: self).map { String(format: "%02x", $0) }.joined() }
}

// Un solo esecutore per gli aggiornamenti dei documenti e la verifica dei byte.
// Nessun URL del processo web viene mai trasformato in un percorso arbitrario.
actor Store {
    private let profileLock: Int32
    private let root: URL
    private let bundle: URL
    private let files = FileManager.default
    nonisolated let keys: Set<String>
    private let slots: [String:Slot]
    private var manifest: Manifest?
    private var edition = ""

    init(home: URL, resources: URL) throws {
        root = home
        bundle = resources.appendingPathComponent("web")
        let data = try Data(contentsOf: resources.appendingPathComponent("slots.json"))
        let registry = try JSONDecoder().decode([String:Slot].self, from: data)
        slots = registry
        keys = Set(registry.keys)
        // Anche un avvio diretto del binario deve rispettare il singolo
        // scrittore. Il sistema rilascia il lock alla chiusura del processo.
        let meta = try files.attributesOfItem(atPath:home.path)
        guard meta[.type] as? FileAttributeType == .typeDirectory else { throw LocalIssue.invalid }
        let fd = open(home.appendingPathComponent(".incastro.lock").path, O_RDWR | O_CREAT | O_NOFOLLOW | O_CLOEXEC, 0o600)
        guard fd >= 0 else { throw LocalIssue.unreadable }
        var info = stat()
        guard fstat(fd,&info) == 0, info.st_mode & S_IFMT == S_IFREG, flock(fd,LOCK_EX | LOCK_NB) == 0 else {
            close(fd)
            throw LocalIssue.invalid
        }
        profileLock = fd
    }

    deinit { close(profileLock) }

    private func folder(_ parts: String...) throws -> URL {
        var url = root
        for part in parts {
            url.appendPathComponent(part, isDirectory: true)
            if !files.fileExists(atPath: url.path) {
                try files.createDirectory(at: url, withIntermediateDirectories: false, attributes: [.posixPermissions: 0o700])
            }
            let meta = try files.attributesOfItem(atPath: url.path)
            guard meta[.type] as? FileAttributeType == .typeDirectory else { throw LocalIssue.invalid }
        }
        return url
    }

    private func read(_ url: URL, _ limit: Int) throws -> Data {
        let meta = try files.attributesOfItem(atPath: url.path)
        guard meta[.type] as? FileAttributeType == .typeRegular,
              let size = meta[.size] as? Int, size <= limit else { throw LocalIssue.tooLarge }
        let fd = open(url.path, O_RDONLY | O_NOFOLLOW | O_CLOEXEC | O_NONBLOCK)
        guard fd >= 0 else { throw LocalIssue.unreadable }
        let file = FileHandle(fileDescriptor:fd,closeOnDealloc:true)
        defer { try? file.close() }
        var info = stat()
        guard fstat(fd,&info) == 0, info.st_mode & S_IFMT == S_IFREG, info.st_size == size else { throw LocalIssue.invalid }
        let data = try file.read(upToCount: size + 1) ?? Data()
        guard data.count == size else { throw LocalIssue.unreadable }
        return data
    }

    // URL indicato dal Finder o dal selettore nativo, mai dalla pagina.
    func projectText(at url: URL) throws -> String {
        guard url.isFileURL, (url.host ?? "").isEmpty || url.host == "localhost",
              url.pathExtension.lowercased() == "json" else { throw LocalIssue.invalid }
        let data = try read(url, 1_000_000)
        guard let text = String(data:data,encoding:.utf8) else { throw LocalIssue.invalid }
        return text
    }

    private func write(_ data: Data, _ url: URL) throws {
        if let meta = try? files.attributesOfItem(atPath:url.path),
           meta[.type] as? FileAttributeType != .typeRegular { throw LocalIssue.invalid }
        try data.write(to: url, options: .atomic)
        try files.setAttributes([.posixPermissions: 0o600], ofItemAtPath: url.path)
    }

    func install() throws {
        let data = try read(bundle.appendingPathComponent("manifest.json"), 1024 * 1024)
        let package = try JSONDecoder().decode(Manifest.self, from: data)
        guard package.product == "Incastro", package.edition == "web",
              package.version.range(of: #"^\d+\.\d+\.\d+$"#, options: .regularExpression) != nil,
              package.assets["index.html"] != nil else { throw LocalIssue.invalid }
        manifest = package
        edition = package.version + "-" + data.digest.prefix(16)
        let target = try folder("Risorse", edition)
        _ = try folder("Risorse", edition, "assets")
        for key in package.assets.keys {
            guard key == "index.html" || key.range(of: #"^assets/[a-z0-9-]+\.[a-f0-9]{16}\.(webp|wasm|json|js|bin|css)$"#, options: .regularExpression) != nil else { throw LocalIssue.invalid }
            _ = try asset(key)
        }
        let local = target.appendingPathComponent("manifest.json")
        if (try? read(local, data.count)) != data { try write(data, local) }
    }

    func asset(_ key: String) throws -> Data {
        guard let entry = manifest?.assets[key], (1...32*1024*1024).contains(entry.bytes) else { throw LocalIssue.missing }
        let dir = key == "index.html" ? try folder("Risorse", edition) : try folder("Risorse", edition, "assets")
        let url = dir.appendingPathComponent(String(key.split(separator: "/").last!))
        func intact(_ content: Data) -> Bool {
            content.count == entry.bytes && content.digest == entry.sha256
        }
        if let data = try? read(url, entry.bytes), intact(data) { return data }
        let data = try read(bundle.appendingPathComponent(key), entry.bytes)
        guard intact(data) else { throw LocalIssue.invalid }
        try write(data, url)
        return data
    }

    func documents() throws -> [String:String] {
        var all = [String:String]()
        for (key, slot) in slots {
            let dir = try folder(slot.folder)
            for suffix in ["", ".precedente"] {
                let url = dir.appendingPathComponent(slot.file + suffix)
                if !files.fileExists(atPath: url.path) { continue }
                let data = try read(url,slot.limit)
                if !slot.accepts(data) { continue }
                all[key] = String(data: data,encoding: .utf8)
                break
            }
        }
        return all
    }

    func save(key: String, text: String) throws {
        guard let slot = slots[key], text.utf8.count <= slot.limit else { throw LocalIssue.invalid }
        let data = Data(text.utf8)
        guard slot.accepts(data) else { throw LocalIssue.invalid }
        let dir = try folder(slot.folder)
        let current = dir.appendingPathComponent(slot.file)
        if files.fileExists(atPath: current.path) {
            let previous = try read(current,slot.limit)
            if previous == data { return }
            let suffix = slot.accepts(previous) ? ".precedente" : ".danneggiato"
            try write(previous,dir.appendingPathComponent(slot.file + suffix))
        }
        try write(data,current)
    }
}
