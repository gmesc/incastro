import Foundation
import Security

// Trasporto MCP stdio per Codex. L'unico destinatario è l'endpoint HTTPS
// di Incastro. Il segreto non passa da config.toml, argv, log o ambiente.
typealias Object = [String:Any]
let endpoint = URL(string: "https://incastro.insegnai.ch/mcp")!
let account = "Incastro MCP"
func query(_ name: String) -> Object {
    [kSecClass as String: kSecClassGenericPassword,
     kSecAttrService as String: "incastro.insegnai.ch/mcp",
     kSecAttrAccount as String: name]
}
func readKey(_ name: String) -> Data? {
    var params = query(name)
    params[kSecReturnData as String] = true
    var item: CFTypeRef?
    guard SecItemCopyMatching(params as CFDictionary, &item) == errSecSuccess else { return nil }
    return item as? Data
}
func saveKey(_ data: Data, _ name: String) -> Bool {
    var params = query(name)
    params[kSecValueData as String] = data
    params[kSecAttrLabel as String] = name + " · incastro.insegnai.ch"
    guard SecItemAdd(params as CFDictionary, nil) == errSecSuccess else { return false }
    return readKey(name) == data
}

final class NoRedirect: NSObject, URLSessionTaskDelegate {
    func urlSession(_ session: URLSession, task: URLSessionTask,
                    willPerformHTTPRedirection response: HTTPURLResponse,
                    newRequest request: URLRequest,
                    completionHandler: @escaping (URLRequest?) -> Void) {
        completionHandler(nil)
    }
}

@main
struct Relay {
    static func main() async {
        switch Array(CommandLine.arguments.dropFirst()) {
        case ["--collaudo"]:
            guard SecItemCopyMatching(query(account) as CFDictionary,nil) == errSecItemNotFound else { exit(1) }
            let name = "Prova MCP " + UUID().uuidString
            guard saveKey(Data(name.utf8),name),
                  SecItemDelete(query(name) as CFDictionary) == errSecSuccess else { exit(1) }
            exit(0)
        case ["--salva"]:
            let data = FileHandle.standardInput.readDataToEndOfFile()
            guard data.count == 64, data.allSatisfy({ (48...57).contains($0) || (97...102).contains($0) }),
                  saveKey(data,account) else { exit(1) }
            exit(0)
        case []: break
        default: exit(2)
        }
        guard let data = readKey(account), data.count == 64,
              let credential = String(data:data,encoding:.ascii) else { exit(1) }
        let config = URLSessionConfiguration.ephemeral
        config.httpShouldSetCookies = false
        config.urlCredentialStorage = nil
        config.urlCache = nil
        let session = URLSession(configuration:config, delegate:NoRedirect(), delegateQueue:nil)
        var version: String?
        while let line = readLine() {
            guard let obj = try? JSONSerialization.jsonObject(with: Data(line.utf8)) as? Object,
                  let method = obj["method"] as? String else { continue }
            var rpc: Object = ["jsonrpc":"2.0","method":method]
            rpc["id"] = obj["id"]
            var params = obj["params"] as? Object ?? [:]
            params.removeValue(forKey:"_meta")
            if method == "initialize" {
                params["clientInfo"] = ["name":"incastro-codex","version":"1.0"]
                params["capabilities"] = Object()
            }
            rpc["params"] = params
            do {
                var request = URLRequest(url:endpoint,timeoutInterval:18)
                request.httpMethod = "POST"
                request.httpBody = try JSONSerialization.data(withJSONObject:rpc)
                request.setValue("application/json",forHTTPHeaderField:"Content-Type")
                request.setValue("application/json, text/event-stream",forHTTPHeaderField:"Accept")
                request.setValue(credential,forHTTPHeaderField:"X-Incastro-Mcp")
                if let version { request.setValue(version,forHTTPHeaderField:"MCP-Protocol-Version") }
                let (body,response) = try await session.data(for:request)
                guard let http = response as? HTTPURLResponse, http.url == endpoint else { throw URLError(.badServerResponse) }
                if obj["id"] == nil { continue }
                guard http.statusCode == 200, body.count <= 131072,
                      let answer = try JSONSerialization.jsonObject(with:body) as? Object,
                      answer["jsonrpc"] as? String == "2.0" else { throw URLError(.badServerResponse) }
                if method == "initialize" { version = (answer["result"] as? Object)?["protocolVersion"] as? String }
                try emit(answer)
            } catch {
                if let id = obj["id"] {
                    try? emit(["jsonrpc":"2.0","id":id,"error":["code":-32001,"message":"Verifica connessione e accesso MCP a Incastro."]])
                }
            }
        }
        session.invalidateAndCancel()
    }
    static func emit(_ obj: Object) throws {
        var data = try JSONSerialization.data(withJSONObject:obj,options:[.withoutEscapingSlashes])
        data.append(10)
        try FileHandle.standardOutput.write(contentsOf:data)
    }
}
