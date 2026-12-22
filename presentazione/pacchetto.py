"""Prepara il sito e i due set grafici. Ispeziona entrambi gli archivi prima di consegnarli."""
from hashlib import sha256
from pathlib import Path
from subprocess import run
from tempfile import TemporaryDirectory
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED
import sys

root = Path(__file__).resolve().parents[1]
dest = root / "dist"
site = dest / "presentazione-02"
guard = Path.home() / ".codex/publication-guard/guard.py"
media = root / "docs/media-verificati.sha256"
icons = ("favicon.ico", "favicon.svg", "favicon-16.png", "favicon-32.png", "favicon-48.png", "apple-touch-icon.png")
required = (*icons, "index.html", "guida/index.html", "OFL-Atkinson.txt", "LICENSE-three.txt",
            *(f"viste/{prefisso}-{i}.webp" for prefisso in ("esploso", "domino", "cerniera") for i in range(1, 6)),
            *(f"viste/guida-{i}.webp" for i in (1, 3, 5)),
            *(f"viste/{fase}.webp" for fase in ("taglio", "tavola-f1", "cava-f1", "fori-f1", "centri-f1", "pezzi", "mortase-f1")))


def allowed(p):
    return (p in required or
            (p.startswith("guida/viste/") and p.endswith(".png")) or
            (p.startswith("viste/") and p.endswith(".webp")))


def inventory():
    pages, marks = {}, {}
    if not site.is_dir() or site.is_symlink():
        raise ValueError("Cartella del sito non verificabile.")
    for f in site.rglob("*"):
        if f.is_symlink():
            raise ValueError("Collegamento inatteso nel sito.")
        if f.is_dir():
            continue
        rel = f.relative_to(site).as_posix()
        if not allowed(rel) or not f.is_file():
            raise ValueError("File inatteso nella cartella di distribuzione.")
        pages["presentazione/" + rel] = f
    if any("presentazione/" + name not in pages for name in required):
        raise ValueError("Sito incompleto.")
    for theme, logo in (("sito", "marchio-sito.svg"), ("webapp", "marchio.svg")):
        marks[theme + "/marchio.svg"] = root / "src" / logo
        for name in icons:
            marks[theme + "/" + name] = root / "src/favicon" / theme / name
    for path in marks.values():
        if not path.is_file() or path.resolve() != path:
            raise ValueError("Risorsa grafica non verificabile.")
    for name in icons:
        if (site / name).read_bytes() != marks["sito/" + name].read_bytes():
            raise ValueError("Favicon non allineate. Ricompila il sito.")
    return {"Incastro-presentazione-02.zip": pages, "Incastro-favicon.zip": marks}


def pack():
    packages = inventory()
    with TemporaryDirectory(dir=dest) as temp:
        digests = {}
        for name, files in packages.items():
            tmp = Path(temp) / name
            with ZipFile(tmp, "w") as z:
                for member, f in sorted(files.items()):
                    item = ZipInfo(member, date_time=(2026, 12, 22, 0, 0, 0))
                    item.external_attr = 0o100644 << 16
                    z.writestr(item, f.read_bytes(), compress_type=ZIP_DEFLATED, compresslevel=9)
            with ZipFile(tmp) as z:
                if z.namelist() != sorted(files) or any(z.read(key) != f.read_bytes() for key, f in files.items()):
                    raise ValueError("I file sono cambiati durante la preparazione.")
            digests[tmp] = sha256(tmp.read_bytes()).hexdigest()
        run([sys.executable, str(guard), "--reviewed-media", str(media), "scan", *map(str, digests)], check=True)
        if any(sha256(path.read_bytes()).hexdigest() != digest for path, digest in digests.items()):
            raise ValueError("Un archivio è cambiato durante la verifica.")
        for path, digest in digests.items():
            path.replace(dest / path.name)
            print(path.name, len(packages[path.name]), "file", digest)


if __name__ == "__main__":
    pack()
