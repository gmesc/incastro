import Foundation

private extension Data {
    func word(_ index: Int) -> UInt32 {
        withUnsafeBytes { $0.loadUnaligned(fromByteOffset: index*4, as: UInt32.self) }
    }
    func number(_ index: Int, _ limits: ClosedRange<Int>) throws -> Int {
        guard let n = Int(exactly: Float(bitPattern: word(index))), limits.contains(n) else { throw LocalIssue.invalid }
        return n
    }
}

// Interfaccia identica al backend Electron. Il processo monouso non riceve
// argomenti, nomi di file utente o percorsi nel pacchetto della scena.
final class NativeJob: @unchecked Sendable {
    private let process = Process()
    private let lock = NSLock()
    private var cancelled = false

    func cancel() {
        lock.withLock {
            cancelled = true
            if process.isRunning { process.terminate() }
        }
    }

    func run(executable: URL, packet: String, show: @escaping @MainActor (Int,Int,String) async throws -> Void) async throws {
        guard packet.utf8.count <= 112*1024*1024,
              let data = Data(base64Encoded:packet), data.count >= 128, data.count <= 84*1024*1024 else { throw LocalIssue.tooLarge }
        let w = try data.number(2,16...4096), h = try data.number(3,16...4096)
        let samples = try data.number(4,1...128)
        let faces = try data.number(6,1...500000), layers = try data.number(7,0...5)
        _ = try data.number(8,0...3)
        guard Float(bitPattern:data.word(0)) == 7222, Float(bitPattern:data.word(1)) == 2,
              w*h <= 8400000, data.count == 128 + faces*132 + layers*1024*512*4 else { throw LocalIssue.invalid }
        let input = Pipe(), output = Pipe()
        try lock.withLock {
            if cancelled { throw LocalIssue.aborted }
            process.executableURL = executable
            process.environment = [:]
            process.standardInput = input
            process.standardOutput = output
            process.standardError = FileHandle.nullDevice
            try process.run()
        }
        defer {
            try? input.fileHandleForWriting.close()
            try? output.fileHandleForReading.close()
            if process.isRunning { process.terminate() }
        }
        var length = UInt32(data.count).littleEndian
        try input.fileHandleForWriting.write(contentsOf: Data(bytes:&length,count:4))
        try input.fileHandleForWriting.write(contentsOf: data)
        try input.fileHandleForWriting.close()
        func read(_ count: Int) throws -> Data {
            var bytes = Data()
            bytes.reserveCapacity(count)
            while bytes.count < count {
                guard let chunk = try output.fileHandleForReading.read(upToCount: count-bytes.count), !chunk.isEmpty else {
                    throw LocalIssue.unreadable
                }
                bytes.append(chunk)
            }
            return bytes
        }
        var lastFrame = Date.distantPast
        for pass in 1...samples {
            let header = try read(8)
            let bytes = Int(header.word(1))
            guard Int(header.word(0)) == pass,
                  bytes == w*h*4 || (bytes == 0 && pass != samples) else { throw LocalIssue.invalid }
            let pixels = try read(bytes)
            if lock.withLock({cancelled}) { throw LocalIssue.aborted }
            let draw = bytes > 0 && (pass == samples || Date().timeIntervalSince(lastFrame) > 0.8)
            let image = draw ? pixels.base64EncodedString() : ""
            if draw { lastFrame = Date() }
            // La pagina conferma di aver consumato il fotogramma prima del successivo.
            try await show(pass,samples,image)
        }
        process.waitUntilExit()
        guard process.terminationStatus == 0 else { throw LocalIssue.unreadable }
    }
}
