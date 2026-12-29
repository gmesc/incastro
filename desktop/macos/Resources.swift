import WebKit

@MainActor
final class Resources: NSObject, WKURLSchemeHandler {
    let store: Store
    let scheme = "incastro"
    let origin = "incastro://app/"
    let entry = URL(string:"incastro://app/index.html")!
    private var pending = Set<ObjectIdentifier>()
    private let types = ["html":"text/html; charset=utf-8","js":"text/javascript; charset=utf-8",
                         "css":"text/css; charset=utf-8","webp":"image/webp","bin":"application/octet-stream","wasm":"application/wasm","json":"application/json"]

    init(_ store:Store) { self.store = store }

    func webView(_ webView: WKWebView, start urlSchemeTask: WKURLSchemeTask) {
        guard let url = urlSchemeTask.request.url, url.absoluteString.hasPrefix(origin),
              urlSchemeTask.request.httpMethod == "GET",
              let type = types[url.pathExtension] else {
            urlSchemeTask.didFailWithError(URLError(.unsupportedURL))
            return
        }
        let key = String(url.absoluteString.dropFirst(origin.count))
        let id = ObjectIdentifier(urlSchemeTask)
        pending.insert(id)
        Task {
            do {
                let data = try await store.asset(key)
                guard pending.remove(id) != nil else { return }
                let response = HTTPURLResponse(url:url,statusCode:200,httpVersion:nil,headerFields:[
                    "Content-Type":type, "Content-Length":String(data.count),
                    "X-Content-Type-Options":"nosniff", "Cache-Control":"no-store",
                    "Referrer-Policy":"no-referrer"
                ])!
                urlSchemeTask.didReceive(response)
                urlSchemeTask.didReceive(data)
                urlSchemeTask.didFinish()
            } catch {
                guard pending.remove(id) != nil else { return }
                urlSchemeTask.didFailWithError(URLError(.resourceUnavailable))
            }
        }
    }

    func webView(_ webView: WKWebView, stop urlSchemeTask: WKURLSchemeTask) {
        pending.remove(ObjectIdentifier(urlSchemeTask))
    }
}
