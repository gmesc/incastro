// Questo controller e i relativi comandi esistono solo nella build -D QA.
import WebKit

@MainActor
final class SmokeTest: NSObject, WKScriptMessageHandler {
    let window: Window
    let home: URL
    init(_ window: Window,home: URL) throws {
        self.window = window
        self.home = home
        super.init()
        let controller = window.page.configuration.userContentController
        controller.add(self,name:"test")
        let script = try String(contentsOfFile:"test/macos/smoke.js",encoding:.utf8)
        let data = FileHandle.standardInput.readDataToEndOfFile()
        let fixture = "const testDocument = '" + data.base64EncodedString() + "';\n"
        controller.addUserScript(WKUserScript(source:fixture + script,injectionTime:.atDocumentStart,forMainFrameOnly:true))
    }
    func start() async throws {
        try await window.display()
        try await Task.sleep(nanoseconds:60_000_000_000)
        print("Tempo scaduto nella prova WebKit")
        exit(2)
    }
    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        guard let status = message.body as? String else { return }
        if status == "APRI_PROGETTO" {
            let url = home.appendingPathComponent("Libreria.cucina.incastro.json")
            NSApp.delegate?.application?(NSApp,open:[url])
            return
        }
        print(String(status.prefix(340)))
        fflush(stdout)
        if status.hasPrefix("ERRORE") { exit(3) }
        if status == "FINE" {
            Task {
                await window.bridge.flush()
                let image = try? await window.page.takeSnapshot(configuration:nil)
                if let data = image?.tiffRepresentation,
                   let bitmap = NSBitmapImageRep(data:data),
                   let png = bitmap.representation(using:.png,properties:[:]) {
                    try? png.write(to:home.appendingPathComponent("test.png"))
                }
                exit(window.bridge.unsaved ? 4 : 0)
            }
        }
    }
}
