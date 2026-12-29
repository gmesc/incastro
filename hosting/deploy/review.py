"""Ispezione delle risorse di Incastro 2.0. Stessi lettori del controllo locale Git."""

import base64
import gzip
import hashlib
import io
import re
import struct
import subprocess
from pathlib import Path
from urllib.parse import unquote_to_bytes

from fontTools.ttLib import TTFont, newTable
from fontTools.ttLib.woff2 import WOFF2DirectoryEntry
from PIL import Image


def stop(reason):
    raise ValueError(reason)


def require(ok, message):
    if not ok:
        stop(message)


def sha(data):
    return hashlib.sha256(data).hexdigest()


# Risorse già identificate nella 2.0. Un cambiamento richiede la verifica di provenienza.
expected_embed = {
    # Icone sintetiche della webapp prodotte da scripts/favicon.mjs e verificate come PNG.
    "3ae4eb3092dad3cad4bd6287e8a6a13890e43fc7acdf5a698b87a59ba40bc422": "favicon-32.png",
    "82807cccecb14421e665fe706ec31faf791e2dfede33669a08a7fa814f878907": "apple-touch-icon.png",
    "00d51d649b40ea74beab5c1a6db5d9d26fa3fe5018bd64dc14e5f51266f2112e": "mdf.webp",
    "1e4cea71d75ec427581d6259fc07148a2e60d60d16cabf4b4f5360487b3f9dc3": "AHNext-normal-lat.woff2",
    "1e74837c53b61f435eaea4818e8150ea09675a4d0044eee6abef5069bd8b784e": "pdfjs-test.otf",
    "306c4280d0cbed46fbff727486bd43b92730181bae80f56941a091f363bdf28b": "deu.traineddata.gz",
    "31d8b302c79906aebbc59af81b62aaeda593b901e00868d32ae0a378c5ff8adb": "bianco.webp",
    "45b4cb346724ac1774f1c36f42f182b887bcdb28ebe63e6fff90ac41f3fcff91": "eng.traineddata.gz",
    "7f4d7a0b0f14eca3a8c778142cc0b5d9da9bb46fd5c7688afe7e1a626d0017d2": "ocr.wasm.gz",
    "9326958939aaa70c66d958b7f1e2369183d4f3c3f871380dbbecc02d1764baa4": "incastro.wasm",
    "9d560cd41a7755f7e753aee262b5d542653af7275e4a2d9fb4d438ad39fd8ef3": "rovere.webp",
    # manifold-3d 4.0.0, package/manifold.wasm del tarball verificato col lockfile.
    "9d749c9e04e6c2af502f2748b4f2fc667e10ecb10ed04ecd63148d8a8f001695": "manifold.wasm",
    "ac2fd51d239500721ef696accba56169438a28741aa46e3e149b99a68846e39f": "noce.webp",
    "ca1969afa9058a41ced4a08bd54f48835cfe79dc6ccf9050dca7da85c9e0a9d9": "AHNext-normal-ext.woff2",
    "de2346d09a45fba6c6dabf5c7d218a419b54e892db646df976eac862a5f74ff5": "betulla.webp",
    "f702fcfad297ce028ede3626d1467b67939f23ff23595f9badd54681cf25a4d3": "ita.traineddata.gz",
}


def number(data, pos, fmt=">I"):
    return struct.unpack_from(fmt, data, pos)[0]


def wasm_sections(data, add, prefix):
    require(data.startswith(b"\0asm\1\0\0\0"), "Intestazione WASM.")
    # Validate the bytecode without instantiation.
    subprocess.run(
        [
            "node",
            "-e",
            "if(!WebAssembly.validate(require('node:fs').readFileSync(0)))process.exit(1)",
        ],
        input=data,
        check=True,
    )
    pos = 8
    seen = []
    while pos < len(data):
        tag = data[pos]
        require(1 <= tag <= 12 and tag not in seen, "Sezione WASM inattesa.")
        seen.append(tag)
        pos += 1
        size = 0
        for shift in range(0, 35, 7):
            val = data[pos]
            size |= (val & 127) << shift
            pos += 1
            if not val & 128:
                break
        else:
            stop("Sottosezione WASM incompleta.")
        require(pos + size <= len(data), "Lunghezza WASM errata.")
        add(prefix + "-" + str(tag) + ".raw", data[pos : pos + size])
        pos += size
    require(10 in seen, "Codice WASM non trovato.")


def read_woff2(data, add, prefix):
    tag, flavor, size, count, zero, sfnt, compressed, _, _, *extras = (
        struct.unpack_from(">4s4sIHHIIHHIIIII", data)
    )
    require(
        tag == b"wOF2"
        and flavor == b"\0\1\0\0"
        and size == len(data)
        and count == 20
        and not zero
        and not any(extras),
        "Font inaspettato o con dati privati.",
    )
    f = io.BytesIO(data)
    f.seek(48)
    tables = []
    for _ in range(count):
        entry = WOFF2DirectoryEntry()
        entry.fromFile(f)
        tables.append(entry)
    packed = f.read(compressed)
    require(
        len(data) - f.tell() < 4 and not any(f.read()), "Coda WOFF2 non riconosciuta."
    )
    raw = subprocess.check_output(
        ["/opt/homebrew/bin/brotli", "-d", "-c"], input=packed
    )
    require(sum(t.length for t in tables) == len(raw), "Tabelle WOFF2 incomplete.")
    add(prefix + ".sfnt-tables", raw)
    offset = 0
    for i, entry in enumerate(tables):
        section = raw[offset : offset + entry.length]
        offset += entry.length
        if section:
            add(prefix + "-" + str(i) + ".raw", section)
        if entry.tag == "name":
            names = newTable("name")
            names.decompile(section, TTFont())
            strings = "\n".join(n.toUnicode() for n in names.names)
            require("Atkinson Hyperlegible Next" in strings, "Font non identificato.")
            add(prefix + "-names.txt", strings.encode())
    require(any(t.tag == "name" for t in tables), "Font senza nomi.")


def inspect_assets(files, add):
    madia = "a43607a83d5225b3f8c384cf08459b6a92eae38aea3960777992e51cd8d9da5a"
    sources = {**expected_embed, madia: "madia.webp"}
    found = set()
    for fp, name in sources.items():
        if name == "manifold.wasm":
            asset = "app/assets/detail-engine." + fp[:16] + ".bin"
            require(asset in files and sha(files[asset]) == fp, "Modulo dei dettagli non integro.")

    def examine(data, embedded=False):
        fp = sha(data)
        require(
            fp in sources, "Risorsa non identificata. Verificare origine e contenuto."
        )
        name = sources[fp]
        if embedded:
            add("interno-" + name, data)
        if fp in found:
            return
        found.add(fp)
        if name.endswith(".woff2"):
            read_woff2(data, add, Path(name).stem)
        elif name in ("favicon-32.png", "apple-touch-icon.png"):
            side = 32 if name == "favicon-32.png" else 180
            require(embedded and data.startswith(b"\x89PNG\r\n\x1a\n"), "Icona inattesa.")
            pos = 8
            for kind in (b"IHDR", b"sBIT", b"sRGB", b"IDAT", b"IEND"):
                require(data[pos + 4:pos + 8] == kind, "Blocco PNG inatteso.")
                pos += 12 + number(data, pos)
            require(pos == len(data), "Coda PNG non riconosciuta.")
            with Image.open(io.BytesIO(data)) as picture:
                picture.verify()
            with Image.open(io.BytesIO(data)) as picture:
                picture.load()
                require(
                    picture.format == "PNG" and picture.mode == "RGBA"
                    and picture.n_frames == 1 and picture.size == (side, side)
                    and not picture.getexif(),
                    "Icona non verificabile.",
                )
                add("icona-" + str(side) + ".rgba", picture.tobytes())
        elif name.endswith(".webp"):
            with Image.open(io.BytesIO(data)) as picture:
                picture.load()
                require(
                    picture.format == "WEBP"
                    and picture.n_frames == 1
                    and not picture.getexif(),
                    "WebP inatteso.",
                )
            size = number(data, 16, "<I")
            require(
                data[:4] == b"RIFF"
                and data[8:16] == b"WEBPVP8 "
                and number(data, 4, "<I") + 8 == len(data)
                and 20 + size + (size % 2) == len(data)
                and not any(data[20 + size :]),
                "Blocchi WebP ulteriori.",
            )
        elif name == "manifold.wasm":
            require(not embedded, "Atteso il modulo separato dei dettagli.")
            wasm_sections(data, add, "manifold")
        elif name == "incastro.wasm":
            wasm_sections(data, add, "kernel")
        elif name.endswith(".gz"):
            unpacked = gzip.decompress(data)
            add(name[:-3], unpacked)
            if name == "ocr.wasm.gz":
                wasm_sections(unpacked, add, "ocr")
            else:
                require(
                    number(unpacked, 0, "<I") == 24, "Numero di blocchi OCR errato."
                )
                slots = struct.unpack_from("<24q", unpacked, 4)
                offsets = [x for x in slots if x != -1] + [len(unpacked)]
                require(
                    offsets[0] == 196 and sorted(set(offsets)) == offsets,
                    "Blocchi OCR incompleti.",
                )
                for k, (start, end) in enumerate(zip(offsets, offsets[1:])):
                    add(name[:-3] + "-" + str(k) + ".raw", unpacked[start:end])
        elif name == "pdfjs-test.otf":
            f = TTFont(io.BytesIO(data))
            add(
                "pdfjs-font-names.txt",
                "\n".join(x.toUnicode() for x in f["name"].names).encode(),
            )
            for k, tag in enumerate(f.reader.keys()):
                add("pdfjs-font-" + str(k) + ".raw", f.reader[tag])
        else:
            stop("Lettore binario mancante.")

    for path, data in files.items():
        if path.endswith((".webp", ".bin", ".woff2", ".wasm")):
            examine(data)
        else:
            data.decode("utf-8", errors="strict")
            require(b"\0" not in data, "Dato binario inatteso.")
            for match in re.finditer(rb"[A-Za-z0-9/+]{384,}={0,2}", data):
                examine(base64.b64decode(match[0], validate=True), True)
    require(found == set(sources), "Inventario risorse incompleto.")
    # Favicon della webapp, freccia dei menu e punto della griglia.
    # Il CSS dell'edizione web ha un proprio file. Ispeziona anche
    # i vettori che contiene e conserva l'inventario complessivo esatto.
    styles = sorted(k for k in files if k.startswith("app/assets/") and k.endswith(".css"))
    icons = [
        data
        for path in ["app/index.html", *styles]
        for data in re.findall(rb'data:image/svg\+xml,([^"]+)', files[path])
    ]
    decoded = [unquote_to_bytes(x) for x in icons]
    require([sha(x) for x in decoded] == [
        "9fd4b543e8f3f6cc3bac0b5512cddc5c5018508dee5d6dba53b6dfe99714b8bf",
        "5d0bed0f4633ed61a48227339639ebc23434703c23eb7ac0ff6c1a6134a62288",
        "3d94831c98f811d9da83e86f45b47a48ff11fed02b6ca587c0a8c34c593afe99",
    ], "Icona vettoriale incorporata da verificare.")
    for i, data in enumerate(decoded):
        add(f"vettore-{i}.svg", data)
