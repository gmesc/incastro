import AppKit
import WebKit

@MainActor
final class Bridge: NSObject, WKScriptMessageHandlerWithReply {
    private let local: Resources
    private let executable: URL
    private var job: NativeJob?
    private var writer: Task<Void,Never>?
    private var serial = 0
    private var errors = Set<String>()
    var projectsReady: (() -> Void)?
    var busy: Bool { writer != nil }
    var unsaved: Bool { !errors.isEmpty }
    func cancel() { job?.cancel() }
    func flush() async { while let pending = writer { await pending.value } }

    init(_ local:Resources, executable:URL) {
        self.local = local
        self.executable = executable
    }

    func userContentController(_ userContentController: WKUserContentController,
                               didReceive message: WKScriptMessage,
                               replyHandler reply: @escaping (Any?, String?) -> Void) {
        guard message.frameInfo.isMainFrame, let view = message.webView, view.url == local.entry,
              message.frameInfo.request.url == local.entry,
              let body = message.body as? [String:Any], let method = body["method"] as? String else {
            reply(nil,"Richiesta non consentita.")
            return
        }
        switch method {
        case "projectsReady":
            reply(true,nil)
            projectsReady?()
        case "read":
            Task {
                do { reply(try await local.store.documents(),nil) }
                catch { reply(nil,"Controlla la cartella dei documenti.") }
            }
        case "save":
            guard let key = body["key"] as? String, let text = body["text"] as? String,
                  key.count < 80, local.store.keys.contains(key), text.utf8.count <= 12*1024*1024 else {
                reply(nil,"Documento non valido."); return
            }
            // Ogni conferma segue l'ordine delle modifiche, anche se l'utente
            // chiude la finestra mentre il disco sta completando la scrittura.
            serial += 1
            let number = serial, previous = writer
            writer = Task {
                await previous?.value
                do {
                    try await local.store.save(key:key,text:text)
                    errors.remove(key)
                    reply(true,nil)
                } catch {
                    errors.insert(key)
                    reply(nil,"Controlla il salvataggio su disco.")
                }
                if number == serial { writer = nil }
            }
        case "render":
            guard job == nil, let data = body["packet"] as? String, let id = body["id"] as? Int else {
                reply(nil,"Render non disponibile."); return
            }
            let work = NativeJob()
            job = work
            Task { [weak view] in
                defer { job = nil }
                do {
                    try await work.run(executable:executable,packet:data) { pass,total,image in
                        guard let view, view.url == self.local.entry else { throw LocalIssue.aborted }
                        try await withCheckedThrowingContinuation { (done: CheckedContinuation<Void, Error>) in
                            view.callAsyncJavaScript(
                                "window.incastroDesktop.frame(id,pass,total,image); return true",
                                arguments:["id":id,"pass":pass,"total":total,"image":image],in:nil,in:.page) { result in
                                done.resume(with:result.map { _ in () })
                            }
                        }
                    }
                    reply(true,nil)
                } catch { reply(nil,"Render interrotto o scena non valida.") }
            }
        case "cancel":
            cancel()
            reply(true,nil)
        case "print":
            let operation = view.printOperation(with: .shared)
            operation.showsPrintPanel = true
            operation.run()
            reply(true,nil)
        default:
            reply(nil,"Richiesta non disponibile.")
        }
    }
}
