import AppKit
import WebKit

@MainActor
final class Window: NSObject, WKUIDelegate, WKNavigationDelegate, WKDownloadDelegate, NSWindowDelegate {
    let panel: NSWindow
    let page: WKWebView
    let bridge: Bridge
    private let local: Resources

    init(local:Resources, files:URL) throws {
        self.local = local
        bridge = Bridge(local,executable:files.appendingPathComponent("incastro-render"))
        let config = WKWebViewConfiguration()
        config.setURLSchemeHandler(local,forURLScheme:local.scheme)
        config.preferences.javaScriptCanOpenWindowsAutomatically = false
        config.mediaTypesRequiringUserActionForPlayback = .all
        #if QA
        config.websiteDataStore = .nonPersistent()
        config.preferences.inactiveSchedulingPolicy = .none
        #endif
        let script = try String(contentsOf:files.appendingPathComponent("bridge.js"),encoding:.utf8)
        let controller = config.userContentController
        controller.addScriptMessageHandler(bridge, contentWorld:.page, name:"incastro")
        controller.addUserScript(WKUserScript(source:script,injectionTime:.atDocumentStart,forMainFrameOnly:true))
        page = WKWebView(frame:.zero,configuration:config)
        let area = NSScreen.main?.visibleFrame.size ?? NSSize(width:1400,height:920)
        let frame = NSRect(x:0,y:0,width:min(area.width-24,1440),height:min(area.height-30,940))
        panel = NSWindow(contentRect:frame,styleMask:[.titled,.closable,.resizable,.miniaturizable],backing:.buffered,defer:false)
        super.init()
        panel.minSize = NSSize(width:650,height:520)
        panel.title = "Incastro"
        panel.isReleasedWhenClosed = false
        panel.delegate = self
        page.navigationDelegate = self
        page.uiDelegate = self
        panel.contentView = page
        panel.center()
    }

    func display() async throws {
        // Impedisce connessioni a siti, server locali e file esterni dal browser.
        let patterns = ["http","https","ws","wss","ftp","file"].map { scheme in
            ["trigger":["url-filter":"^" + scheme + ":"],"action":["type":"block"]]
        }
        let rules = String(decoding:try JSONSerialization.data(withJSONObject:patterns),as:UTF8.self)
        let list = try await WKContentRuleListStore.default().compileContentRuleList(forIdentifier:"IncastroOffline",encodedContentRuleList:rules)
        if let list { page.configuration.userContentController.add(list) }
        else { throw LocalIssue.invalid }
        panel.makeKeyAndOrderFront(nil)
        page.load(URLRequest(url:local.entry))
    }

    func openProject(_ urls: [URL]) {
        func warn(_ reason:String) {
            let alert = NSAlert()
            alert.messageText = "Impossibile aprire il progetto"
            alert.informativeText = reason
            alert.beginSheetModal(for:panel)
        }
        guard urls.count == 1, let url = urls.first else {
            warn("Apri un solo progetto alla volta.")
            return
        }
        Task {
            do {
                let text = try await local.store.projectText(at:url)
                guard page.url == local.entry else { throw LocalIssue.invalid }
                let result = try await page.callAsyncJavaScript(
                    "return await window.incastroDesktop.importProject(text)",
                    arguments:["text":text],contentWorld:.page)
                guard let message = result as? String else { throw LocalIssue.invalid }
                if !message.isEmpty { warn(message) }
            } catch LocalIssue.tooLarge {
                warn("Scegli un file JSON di dimensioni fino a 1 MB.")
            } catch {
                warn("Controlla di aver scelto un file JSON di Incastro e di avere i permessi di lettura.")
            }
        }
    }

    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        guard let url = action.request.url else { decisionHandler(.cancel); return }
        if action.shouldPerformDownload && url.scheme == "blob" {
            decisionHandler(.download)
        } else if url == local.entry || (action.targetFrame?.isMainFrame == false && url.scheme == "about") {
            decisionHandler(.allow)
        } else { decisionHandler(.cancel) }
    }
    func webView(_ webView: WKWebView, navigationAction: WKNavigationAction, didBecome download: WKDownload) {
        download.delegate = self
    }
    func download(_ download: WKDownload, decideDestinationUsing response: URLResponse, suggestedFilename: String,
                  completionHandler: @escaping (URL?) -> Void) {
        #if QA
        let temp = URL(fileURLWithPath:ProcessInfo.processInfo.environment["INCASTRO_QA_PROFILE"]!)
        let name = suggestedFilename.hasSuffix(".json") ? "Progetto.incastro.json" : "Export.png"
        completionHandler(temp.appendingPathComponent(name))
        #else
        let save = NSSavePanel()
        save.nameFieldStringValue = (suggestedFilename as NSString).lastPathComponent
        save.canCreateDirectories = true
        save.beginSheetModal(for:panel) { result in completionHandler(result == .OK ? save.url : nil) }
        #endif
    }
    #if QA
    func downloadDidFinish(_ download:WKDownload) {
        page.evaluateJavaScript("window.downloadCompleted=true")
    }
    #endif
    func webView(_ webView: WKWebView, runOpenPanelWith parameters: WKOpenPanelParameters,
                 initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping ([URL]?) -> Void) {
        guard frame.isMainFrame, webView.url == local.entry else { completionHandler(nil); return }
        let choose = NSOpenPanel()
        choose.allowsMultipleSelection = parameters.allowsMultipleSelection
        choose.canChooseDirectories = false
        choose.beginSheetModal(for:panel) { reply in completionHandler(reply == .OK ? choose.urls : nil) }
    }
    func webView(_ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message:String,
                 initiatedByFrame frame:WKFrameInfo, completionHandler:@escaping(Bool)->Void) {
        let alert = NSAlert()
        alert.messageText = String(message.prefix(600))
        alert.addButton(withTitle:"Conferma")
        alert.addButton(withTitle:"Annulla")
        alert.beginSheetModal(for:panel) { result in completionHandler(result == .alertFirstButtonReturn) }
    }
    func webViewWebContentProcessDidTerminate(_ webView:WKWebView) {
        #if QA
        print("Terminazione del processo WKWebView")
        exit(5)
        #else
        bridge.cancel()
        let alert = NSAlert()
        alert.messageText = "La vista di Incastro si è interrotta."
        alert.informativeText = "Riapri l’ultimo progetto salvato sul computer."
        alert.addButton(withTitle:"Riapri")
        alert.addButton(withTitle:"Chiudi")
        alert.beginSheetModal(for:panel) { result in
            if result == .alertFirstButtonReturn { webView.load(URLRequest(url:self.local.entry)) }
            else { NSApp.terminate(nil) }
        }
        #endif
    }
    func windowShouldClose(_ sender:NSWindow) -> Bool {
        NSApp.terminate(nil)
        return false
    }
    func confirmExit() -> Bool {
        if !bridge.unsaved { return true }
        let alert = NSAlert()
        alert.messageText = "Alcune modifiche non sono state scritte sul disco."
        alert.informativeText = "Puoi tornare al progetto per esportare una copia."
        alert.addButton(withTitle:"Resta nel progetto")
        alert.addButton(withTitle:"Chiudi comunque")
        return alert.runModal() == .alertSecondButtonReturn
    }
}
