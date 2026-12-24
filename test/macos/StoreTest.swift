import Foundation

private enum TestError:Error { case unexpectedlyAllowed, inconsistent }

@main
struct StorageTest {
    static func expectFailure(_ operation:() async throws -> Void) async throws {
        do { try await operation() }
        catch { return }
        throw TestError.unexpectedlyAllowed
    }

    static func main() async throws {
        let fs=FileManager.default
        let dir=fs.temporaryDirectory.appendingPathComponent("incastro-disco-" + UUID().uuidString,isDirectory:true)
        let profile=dir.appendingPathComponent("profilo",isDirectory:true)
        let other=dir.appendingPathComponent("altro",isDirectory:true)
        try fs.createDirectory(at:profile,withIntermediateDirectories:true)
        try fs.createDirectory(at:other,withIntermediateDirectories:false)
        defer { try? fs.removeItem(at:dir) }
        let bundle=URL(fileURLWithPath:".build/mac-qa/Incastro.app/Contents/Resources",isDirectory:true)
        let store=try Store(home:profile,resources:bundle)
        defer { withExtendedLifetime(store) {} }
        try await store.install()
        let project="incastro.progetto.v1"
        let file=profile.appendingPathComponent("Progetti/Mobile.incastro.json")
        let key="index.html"
        let original=try await store.asset(key)
        let editions=try fs.contentsOfDirectory(at:profile.appendingPathComponent("Risorse"),includingPropertiesForKeys:nil)
        guard editions.count == 1 else { throw TestError.inconsistent }
        let index=editions[0].appendingPathComponent(key)
        try Data("danno".utf8).write(to:index)
        let repaired=try await store.asset(key)
        guard try original == repaired && Data(contentsOf:index) == original else { throw TestError.inconsistent }
        try await expectFailure { _ = try await store.asset("../index.html") }
        try await expectFailure { try await store.save(key:"../test",text:"{}") }
        try await expectFailure { try await store.save(key:project,text:"[1]") }
        try await expectFailure { try await store.save(key:project,text:String(repeating:"x",count:2200000)) }
        let first="{\"n\":1}",second="{\"n\":2}",third="{\"n\":3}"
        let source = other.appendingPathComponent("Prova cucina.incastro.json")
        try Data(first.utf8).write(to:source)
        guard try await store.projectText(at:source) == first else { throw TestError.inconsistent }
        try await expectFailure { _ = try await store.projectText(at:URL(string:"https://example.invalid/a.json")!) }
        try await expectFailure { _ = try await store.projectText(at:index) }
        let alias = other.appendingPathComponent("copia.json")
        try fs.createSymbolicLink(at:alias,withDestinationURL:source)
        try await expectFailure { _ = try await store.projectText(at:alias) }
        try Data(repeating:32,count:1_000_001).write(to:source)
        try await expectFailure { _ = try await store.projectText(at:source) }
        print("Apertura locale · permessi di lettura, tipo e dimensione del file verificati")
        try await store.save(key:project,text:first)
        try await store.save(key:project,text:second)
        let broken=Data("{".utf8)
        try broken.write(to:file)
        guard try await store.documents()[project] == first else { throw TestError.inconsistent }
        try await store.save(key:project,text:third)
        guard try Data(contentsOf:file.appendingPathExtension("danneggiato")) == broken,
              try String(contentsOf:file.appendingPathExtension("precedente"),encoding:.utf8) == first,
              try await store.documents()[project] == third else { throw TestError.inconsistent }
        let outside=other.appendingPathComponent("esterno")
        try Data(second.utf8).write(to:outside)
        try fs.removeItem(at:file)
        try fs.createSymbolicLink(at:file,withDestinationURL:outside)
        try await expectFailure { try await store.save(key:project,text:third) }
        guard try String(contentsOf:outside,encoding:.utf8) == second else { throw TestError.inconsistent }
        print("Archivio Swift · riparazione delle risorse, ripresa del progetto e protezione dei file verificate")
        try await expectFailure { _ = try Store(home:profile,resources:bundle) }
        let linked=dir.appendingPathComponent("collegamento")
        try fs.createSymbolicLink(at:linked,withDestinationURL:other)
        try await expectFailure { _ = try Store(home:linked,resources:bundle) }
        print("Profilo Swift · accesso esclusivo e rifiuto di percorsi indiretti verificati")
    }
}
