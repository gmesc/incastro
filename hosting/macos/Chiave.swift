import AppKit
import Foundation
import Security

// Il programma è locale. Non accetta password come argomento e non le stampa.
let host = "incastro.insegnai.ch"
let name = "Incastro"
typealias Query = [String:Any]
func lookup(_ account: String) -> Query {
    [kSecClass as String: kSecClassGenericPassword,
     kSecAttrService as String: host,
     kSecAttrAccount as String: account]
}
func read(_ account: String) -> Data? {
    var query = lookup(account)
    query[kSecReturnData as String] = true
    var result: CFTypeRef?
    guard SecItemCopyMatching(query as CFDictionary, &result) == errSecSuccess else { return nil }
    return result as? Data
}
func save(_ value: Data, as account: String) -> Bool {
    var query = lookup(account)
    query[kSecAttrLabel as String] = account + " · " + host
    query[kSecValueData as String] = value
    guard SecItemAdd(query as CFDictionary, nil) == errSecSuccess else { return false }
    if read(account) == value { return true }
    // La voce è stata appena creata da questo processo.
    SecItemDelete(lookup(account) as CFDictionary)
    return false
}
func valid(_ value: Data) -> Bool {
    value.count == 24 && value.allSatisfy {
        (65...90).contains($0) || (97...122).contains($0) || (48...57).contains($0) || $0 == 45 || $0 == 95
    }
}
func selfTest() -> Bool {
    let account = "Prova " + UUID().uuidString
    let value = Data(UUID().uuidString.prefix(24).utf8)
    guard valid(value), save(value, as: account) else { return false }
    let ok = read(account) == value
    return SecItemDelete(lookup(account) as CFDictionary) == errSecSuccess && ok
}

func copyLocally(_ value: Data) -> Int? {
    let board = NSPasteboard.general
    let item = NSPasteboardItem()
    guard item.setData(value, forType: .string),
          item.setData(Data(), forType: NSPasteboard.PasteboardType("org.nspasteboard.ConcealedType"))
    else { return nil }
    board.prepareForNewContents(with: .currentHostOnly)
    return board.writeObjects([item]) ? board.changeCount : nil
}

final class Accesso: NSObject, NSApplicationDelegate {
    private var copied: Int?
    private var dialogOpen = false
    private var timer: Timer?
    func applicationDidFinishLaunching(_ notification: Notification) { show() }
    func applicationShouldHandleReopen(_ sender: NSApplication, hasVisibleWindows flag: Bool) -> Bool {
        if !dialogOpen { show() }
        return true
    }
    func applicationWillTerminate(_ notification: Notification) {
        if let count = copied, NSPasteboard.general.changeCount == count {
            NSPasteboard.general.clearContents()
        }
    }
    func show() {
        NSApp.activate(ignoringOtherApps: true)
        dialogOpen = true
        defer { dialogOpen = false }
        let box = NSAlert()
        box.messageText = "Accesso a Incastro"
        box.informativeText = "Copia la password di incastro.insegnai.ch dal Portachiavi di questo Mac. Incollala nel campo Password con ⌘V e premi Accedi.\n\nLa copia negli appunti verrà cancellata dopo un minuto."
        box.addButton(withTitle: "Copia e apri Incastro")
        box.addButton(withTitle: "Copia password")
        box.addButton(withTitle: "Annulla").keyEquivalent = "\u{1b}"
        let result = box.runModal()
        guard result == .alertFirstButtonReturn || result == .alertSecondButtonReturn else {
            NSApp.terminate(nil)
            return
        }
        guard let value = read(name), valid(value), let change = copyLocally(value) else {
            let alert = NSAlert()
            alert.messageText = "Password non disponibile"
            alert.informativeText = "In Accesso Portachiavi, cerca incastro.insegnai.ch nel portachiavi di login di questo Mac."
            alert.runModal()
            NSApp.terminate(nil)
            return
        }
        copied = change
        timer?.invalidate()
        timer = Timer.scheduledTimer(withTimeInterval: 60, repeats: false) { _ in
            NSApp.terminate(nil)
        }
        NSApp.hide(nil)
        if result == .alertFirstButtonReturn, let url = URL(string:"https://" + host + "/app") {
            NSWorkspace.shared.open(url)
        }
    }
}

switch CommandLine.arguments.dropFirst().first {
case "--collaudo":
    exit(selfTest() ? 0 : 1)
case "--libero":
    exit(SecItemCopyMatching(lookup(name) as CFDictionary, nil) == errSecItemNotFound ? 0 : 1)
case "--salva":
    guard isatty(STDIN_FILENO) == 0 else { exit(2) }
    var data = FileHandle.standardInput.readDataToEndOfFile()
    let ok = valid(data) && save(data, as: name)
    data.resetBytes(in: 0..<data.count)
    exit(ok ? 0 : 1)
case "--verifica":
    exit(read(name).map(valid) == true ? 0 : 1)
case nil:
    let app = NSApplication.shared
    let delegate = Accesso()
    app.delegate = delegate
    app.setActivationPolicy(.accessory)
    app.run()
default:
    exit(2)
}
