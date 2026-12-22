"""Inventario della presentazione pubblica e lettori dei media sintetici."""

import base64
import io
import re
import struct
import zlib

from PIL import Image
from review import require, sha


def png_pixels(data, icon=False):
    require(data.startswith(b"\x89PNG\r\n\x1a\n"), "Intestazione PNG assente.")
    pos, tags = 8, []
    while pos < len(data):
        size, tag = struct.unpack_from(">I4s", data, pos)
        end = pos + 8 + size
        require(end + 4 <= len(data) and zlib.crc32(data[pos+4:end]) == struct.unpack_from(">I", data, end)[0],
                "Blocco PNG non integro.")
        if tag == b"sBIT":
            require(data[pos+8:end] == bytes([8]*4), "Profondità colore inattesa.")
        if tag == b"sRGB":
            require(data[pos+8:end] == bytes([0]), "Profilo PNG inatteso.")
        tags.append(tag)
        pos = end + 4
    header = [b"IHDR", b"sBIT", b"sRGB"] if icon else [b"IHDR"]
    body = tags[len(header):-1]
    require(pos == len(data) and tags[:len(header)] == header and body and set(body) == {b"IDAT"}
            and tags[-1] == b"IEND", "Dati PNG aggiuntivi.")
    with Image.open(io.BytesIO(data)) as image:
        image.load()
        require(image.format == "PNG" and image.n_frames == 1 and not image.getexif(), "PNG inatteso.")
        if icon:
            require(image.mode == "RGBA" and image.width == image.height and image.width in (16, 32, 48, 180),
                    "Dimensioni icona inattese.")
        return image.tobytes()


def icon_layers(data, png, add):
    """Ogni DIB deve riprodurre il PNG verificato, compresa la maschera."""
    require(struct.unpack_from("<HHH", data) == (0, 1, 3), "Intestazione ICO inattesa.")
    pos = 54
    for i, n in enumerate((16, 32, 48)):
        stride = 4 * ((n+31)//32)
        size = 40 + 4*n*n + n*stride
        require(struct.unpack_from("<BBBBHHII", data, 6+i*16) == (n, n, 0, 0, 1, 32, size, pos),
                "Sezione ICO inattesa.")
        dib = data[pos:pos+size]
        require(struct.unpack_from("<IiiHHIIiiII", dib) == (40, n, n*2, 1, 32, 0, n*n*4, 0, 0, 0, 0),
                "Formato DIB inatteso.")
        color = dib[40:40+4*n*n]
        rgba = Image.frombytes("RGBA", (n, n), color, "raw", "BGRA", 0, -1).tobytes()
        mask = bytearray(stride*n)
        for k, alpha in enumerate(color[3::4]):
            if not alpha:
                y, x = divmod(k, n)
                mask[y*stride+x//8] |= 128 >> (x % 8)
        require(dib[40+4*n*n:] == mask and rgba == png_pixels(png(n), True), "Icone non corrispondenti.")
        add(str(n)+".dib", dib)
        add(str(n)+".rgba", rgba)
        pos += size
    require(pos == len(data), "Coda ICO inattesa.")


def inspect_site(site, root, registry, add):
    # Tutti i nomi sono relativi a site/. Non esporre la tavola di revisione,
    # i filmati, le prove WebGL o un progetto salvato.
    source = root/"presentazione"
    icons = root/"src/favicon/sito"
    expected = {"index.html", "guida/index.html", "OFL-Atkinson.txt", "LICENSE-three.txt",
                "favicon.svg", "favicon.ico", "apple-touch-icon.png",
                "favicon-16.png", "favicon-32.png", "favicon-48.png"}
    images = {"viste/"+p.name:p for p in (source/"risorse/viste").glob("*.webp")}
    images.update({"guida/viste/"+p.name:p for p in (source/"guida/viste").glob("*.png")})
    require(set(site) == expected | set(images) and
            all(re.fullmatch(r"(viste/[a-z0-9-]+\.webp|guida/viste/[a-z0-9-]+\.png)", p) for p in images),
            "Inventario della presentazione inatteso.")
    require({f"viste/esploso-{n}.webp" for n in range(1, 6)} <= set(images),
            "Mancano le viste alternative.")
    approved = set(re.findall(r"^([0-9a-f]{64})(?=\s|$)", registry.read_text(), re.M))
    for path, data in site.items():
        if path in images or path.endswith((".png", ".ico", ".svg")):
            copy = images.get(path, icons/path)
            require(not copy.is_symlink() and data == copy.read_bytes(), "Risorsa pubblica alterata.")
        if path.endswith((".png", ".ico", ".webp")):
            require(sha(data) in approved, "Media da riesaminare prima della pubblicazione.")
        if path.endswith(".png"):
            png_pixels(data, path not in images)
        elif path.endswith(".ico"):
            icon_layers(data, lambda n: site[f"favicon-{n}.png"], lambda k, v: add("sito-"+k, v))
        elif path.endswith(".webp"):
            inspect_webp(data)
        else:
            text = data.decode("utf-8", errors="strict")
            require("\0" not in text, "Testo non verificabile.")
            if path.endswith(".html"):
                require('href="https://incastro.insegnai.ch/app"' in text and
                        not re.search(r"window\.prova|\.incastro\.json|<a\b[^>]*\bdownload\b", text),
                        "Collegamenti pubblici da verificare.")
            if path != "index.html":
                require(not re.search(r"[a-zA-Z0-9/+]{384,}", text), "Sezione inattesa.")
    # Le risorse incorporate sono le stesse già esaminate per l'app e il
    # fotogramma del render, verificato a parte. Ispezionare anche i byte estratti.
    refs = [root/"src/engine/incastro.wasm", root/"src/fonti/AHNext-normal-lat.woff2",
            root/"src/materiali/betulla.webp", root/"src/materiali/mdf.webp", source/"risorse/materiali.webp"]
    resources = {sha(p.read_bytes()):p for p in refs}
    for chunk in re.findall(rb"[A-Za-z0-9/+]{384,}={0,2}", site["index.html"]):
        raw = base64.b64decode(chunk, validate=True)
        key = sha(raw)
        require(key in resources, "Risorsa incorporata non riconosciuta.")
        ref = resources.pop(key)
        require(raw == ref.read_bytes() and not ref.is_symlink(), "Risorsa non corrispondente.")
        if ref.suffix == ".webp":
            require(key in approved, "Render da verificare.")
            inspect_webp(raw)
        add("sito-"+ref.name, raw)
    require(not resources, "Risorse mancanti nella presentazione.")


def inspect_webp(data):
    size = struct.unpack_from("<I", data, 16)[0]
    require(data[:4] == b"RIFF" and data[8:16] == b"WEBPVP8 "
            and struct.unpack_from("<I", data, 4)[0]+8 == len(data)
            and 20+size+(size % 2) == len(data) and not any(data[20+size:]), "Blocchi WebP ulteriori.")
    with Image.open(io.BytesIO(data)) as image:
        image.load()
        require(image.format == "WEBP" and image.n_frames == 1 and not image.getexif(), "WebP inatteso.")
