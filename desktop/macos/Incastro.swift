import AppKit
import WebKit

@main @MainActor
final class Incastro: NSObject, NSApplicationDelegate {
    private var window: Window?
    private var home: URL?
    private var waiting = false

    static func main() {
        signal(SIGPIPE,SIG_IGN) // Un annullamento può chiudere la pipe durante la scrittura.
        let app = NSApplication.shared
        let appDelegate = Incastro()
        app.setActivationPolicy(.regular)
        app.delegate = appDelegate
        withExtendedLifetime(appDelegate) { app.run() }
    }

    func applicationDidFinishLaunching(_ notification: Notification) {
        Task {
            do {
                let manager = FileManager.default
                #if QA
                guard let profile = ProcessInfo.processInfo.environment["INCASTRO_QA_PROFILE"] else { throw LocalIssue.invalid }
                let directory = URL(fileURLWithPath:profile,isDirectory:true)
                #else
                let support = try manager.url(for:.applicationSupportDirectory,in:.userDomainMask,appropriateFor:nil,create:true)
                let directory = support.appendingPathComponent("Incastro",isDirectory:true)
                #endif
                guard let files = Bundle.main.resourceURL else { throw LocalIssue.missing }
                try manager.createDirectory(at:directory,withIntermediateDirectories:true,attributes:[.posixPermissions:0o700])
                home = directory
                let store = try Store(home:directory,resources:files)
                try await store.install()
                installMenu()
                let w = try Window(local:Resources(store),files:files)
                window = w
                #if QA
                let qa = try SmokeTest(w,home:directory)
                try await qa.start()
                #else
                try await w.display()
                NSApp.activate(ignoringOtherApps:true)
                #endif
            } catch {
                #if QA
                print("Errore di avvio del collaudo",error)
                exit(1)
                #else
                let alert = NSAlert()
                alert.messageText = "Avvio di Incastro non riuscito"
                alert.informativeText = "Controlla i permessi della cartella dati e la copia dell’applicazione."
                alert.runModal()
                NSApp.terminate(nil)
                #endif
            }
        }
    }

    func applicationShouldTerminate(_ sender: NSApplication) -> NSApplication.TerminateReply {
        guard let w = window else { return .terminateNow }
        w.bridge.cancel()
        if !w.bridge.busy { return w.confirmExit() ? .terminateNow : .terminateCancel }
        if !waiting {
            waiting = true
            Task {
                await w.bridge.flush()
                waiting = false
                sender.reply(toApplicationShouldTerminate:w.confirmExit())
            }
        }
        return .terminateLater
    }

    @objc private func showData() {
        if let home { NSWorkspace.shared.open(home) }
    }
    @objc private func printView() {
        window?.page.evaluateJavaScript("window.print()")
    }
    private func installMenu() {
        let main = NSMenu()
        func submenu(_ name:String) -> NSMenu {
            let menu = NSMenu(title:name)
            let item = NSMenuItem()
            item.submenu = menu
            main.addItem(item)
            return menu
        }
        let program = submenu("Incastro")
        program.addItem(withTitle:"Informazioni su Incastro",action:#selector(NSApplication.orderFrontStandardAboutPanel(_:)),keyEquivalent:"")
        program.addItem(withTitle:"Mostra risorse e progetti",action:#selector(showData),keyEquivalent:"").target = self
        program.addItem(.separator())
        program.addItem(withTitle:"Nascondi Incastro",action:#selector(NSApplication.hide(_:)),keyEquivalent:"h")
        program.addItem(withTitle:"Esci da Incastro",action:#selector(NSApplication.terminate(_:)),keyEquivalent:"q")
        let file = submenu("File")
        file.addItem(withTitle:"Stampa…",action:#selector(printView),keyEquivalent:"p").target = self
        file.addItem(withTitle:"Chiudi",action:#selector(NSWindow.performClose(_:)),keyEquivalent:"w")
        let edit = submenu("Modifica")
        for (label,action,key) in [("Annulla","undo:","z"),("Ripeti","redo:","Z"),("Taglia","cut:","x"),
                                   ("Copia","copy:","c"),("Incolla","paste:","v"),("Seleziona tutto","selectAll:","a")] {
            edit.addItem(withTitle:label,action:NSSelectorFromString(action),keyEquivalent:key)
        }
        NSApp.mainMenu = main
    }
}
