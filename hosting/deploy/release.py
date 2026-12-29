"""Distribuzione su un solo host. Ogni invio richiede il controllo privacy."""

import argparse
import gzip
import io
import json
import os
import re
import shlex
import subprocess
import sys
import tarfile
import tempfile
import time
from pathlib import Path

from review import inspect_assets, require, sha
from public_site import inspect_site

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
OUTPUT = ROOT / ".build/sito-protetto"
GUARD = Path.home() / ".codex/publication-guard/guard.py"
MEDIA = ROOT / "docs/media-verificati.sha256"
APP = ROOT / "dist/Chiave Incastro.app"
KEY = APP / "Contents/MacOS/Chiave"
# Alias già presente nel client SSH locale. Nessun segreto nel pacchetto.
SSH = [
    "ssh",
    "-T",
    "-o",
    "BatchMode=yes",
    "-o",
    "StrictHostKeyChecking=yes",
    "-o",
    "ConnectTimeout=12",
    "-o",
    "ForwardAgent=no",
    "-o",
    "ClearAllForwardings=yes",
    "mv-infomaniak",
]
ACTIONS = ("stage", "activate", "restore")
UPDATE = ("update-stage", "update-activate", "update-check", "update-restore")


def package():
    files = {}
    for path in OUTPUT.rglob("*"):
        require(not path.is_symlink(), "Collegamento non consentito.")
        if path.is_dir():
            continue
        require(path.is_file(), "File non ispezionabile.")
        files[path.relative_to(OUTPUT).as_posix()] = path.read_bytes()
    provision = HERE / "provision.php"
    require(not provision.is_symlink(), "Componente non verificabile.")
    files["deploy/provision.php"] = provision.read_bytes()
    manifest = json.loads(files["app/manifest.json"])
    require(
        manifest["product"] == "Incastro" and manifest["edition"] == "web",
        "Edizione inattesa.",
    )
    expected = {
        "app/manifest.json",
        "deploy/provision.php",
        "server/index.php",
        "server/access.php",
        "server/mcp.php",
        "server/limits.php",
        "server/htaccess",
        "login/index.html",
        "login/accesso.js",
        "login/accesso.css",
        "login/madia.webp",
        "login/marchio.svg",
        "login/carattere.woff2",
        "login/OFL.txt",
    }
    require("index.html" in manifest["assets"], "Documento mancante.")
    for name, meta in manifest["assets"].items():
        require(
            name == "index.html"
            or re.fullmatch(
                r"assets/[a-z0-9-]+\.[0-9a-f]{16}\.(?:webp|wasm|bin|js|json|css)", name
            ),
            "Percorso non consentito.",
        )
        key = "app/" + name
        expected.add(key)
        require(
            meta == {"bytes": len(files[key]), "sha256": sha(files[key])},
            "Impronta diversa dal manifesto.",
        )
        if name != "index.html":
            require(
                name.split(".")[1] == meta["sha256"][:16],
                "Nome non corrispondente ai byte.",
            )
    site = {k[5:]: v for k, v in files.items() if k.startswith("site/")}
    private = {k: v for k, v in files.items() if not k.startswith("site/")}
    require(set(private) == expected, "Inventario non corrispondente.")
    require(
        any(
            k.startswith("app/assets/incastro.") and b"incastroSignOut" in v
            for k, v in files.items()
        ),
        "Manca la gestione dell'uscita.",
    )
    sections = {}

    def add(name, data):
        require(
            name not in sections and Path(name).name == name and data,
            "Sezione mancante o duplicata.",
        )
        sections[name] = data

    inspect_assets(private, add)
    inspect_site(site, ROOT, MEDIA, add)
    output = io.BytesIO()
    with tarfile.open(fileobj=output, mode="w", format=tarfile.USTAR_FORMAT) as tar:
        for name, content in sorted(files.items()):
            item = tarfile.TarInfo(name)
            item.size = len(content)
            item.mode = 0o600
            item.mtime = item.uid = item.gid = 0
            item.uname = item.gname = ""
            tar.addfile(item, io.BytesIO(content))
    payload = gzip.compress(output.getvalue(), mtime=0)
    with tarfile.open(fileobj=io.BytesIO(payload), mode="r:gz") as tar:
        require(
            {m.name: tar.extractfile(m).read() for m in tar} == files,
            "Archivio incompleto.",
        )
    print(
        f"Distribuzione · {len(files)} file · {len(sections)} componenti interni · {len(payload)} byte",
        flush=True,
    )
    return payload, sections


def privacy(artifacts, label):
    # La copia privata è solo di lettura. L'invio usa gli stessi byte immutabili
    # in memoria, ricontrollati dopo l'ispezione di archivio, sezioni e comando.
    require(GUARD.is_file() and MEDIA.is_file(), "Verificatore o registro mancante.")
    with tempfile.TemporaryDirectory(prefix="incastro-sito-") as folder:
        target = Path(folder)
        snapshots = {}
        for name, data in artifacts.items():
            require(Path(name).name == name, "Percorso non valido.")
            path = target / name
            with path.open("xb") as out:
                out.write(data)
                os.fchmod(out.fileno(), 0o400)
            snapshots[path] = data
        result = subprocess.run(
            [
                sys.executable,
                str(GUARD),
                "--reviewed-media",
                str(MEDIA),
                "scan",
                *map(str, snapshots),
            ],
            capture_output=True,
            timeout=600,
        )
        summary = re.search(
            rb"^Controllo superato: ([0-9]+) payload, ([0-9]+) file o membri\.$",
            result.stdout + b"\n" + result.stderr,
            re.M,
        )
        require(
            result.returncode == 0
            and summary
            and int(summary[1]) == len(artifacts)
            and int(summary[2]) >= len(artifacts),
            "Controllo privacy bloccato o incompleto. Trasferimento annullato.",
        )
        require(
            all(
                not p.is_symlink() and p.read_bytes() == raw
                for p, raw in snapshots.items()
            ),
            "I dati sono cambiati dopo la verifica.",
        )
        print(
            f"Privacy · {label} · {int(summary[2])} file o membri verificati",
            flush=True,
        )


class Distribution:
    def __init__(self, previous=None):
        if previous is not None:
            require(re.fullmatch("[a-f0-9]{64}", previous), "Impronta di origine non valida.")
        self.payload, self.sections = package()
        fingerprint = sha(self.payload)
        source = (HERE / "remote.py").read_text()
        stamp = str(time.time_ns())
        self.commands = {
            a: shlex.join(["python3", "-c", source, a, fingerprint, stamp] + ([previous] if previous else []))
            for a in (UPDATE if previous else ACTIONS)
        }
        self.activating = False

    def checked(self, phases):
        files = {**self.sections, "incastro.tar.gz": self.payload}
        for action in phases:
            files[action + ".sh"] = self.commands[action].encode()
        privacy(files, " + ".join(phases))

    def remote(self, action):
        # Unico punto di scrittura SSH. Controllo obbligatorio a ogni passaggio.
        self.checked([action])
        request = self.payload if action in ("stage", "update-stage") else b""
        if action in ("activate", "update-activate"):
            self.activating = True
        result = subprocess.run(
            [*SSH, self.commands[action]],
            input=request,
            capture_output=True,
            timeout=180,
        )
        if result.returncode != 0:
            failure = re.search(rb"incastro-stop-([a-zA-Z-]{2,24})\b", result.stderr)
            code = failure[1].decode() if failure else str(result.returncode)
            raise RuntimeError(
                "Operazione sul sito interrotta · " + action + " · " + code
            )
        if action == "stage":
            require(
                re.fullmatch(rb"[a-zA-Z0-9_-]{24}", result.stdout),
                "Consegna credenziale non riuscita.",
            )
            return result.stdout
        require(not result.stdout, "Risposta imprevista dall’hosting.")


def key(action, data=b""):
    result = subprocess.run(
        [str(KEY), action], input=data, capture_output=True, timeout=60
    )
    require(
        result.returncode == 0 and not result.stdout,
        "Portachiavi non disponibile o voce già presente · " + action,
    )


def deploy(dist):
    subprocess.run(
        ["/usr/bin/codesign", "--verify", "--deep", "--strict", str(APP)],
        check=True,
        capture_output=True,
    )
    key("--libero")
    key("--collaudo")
    dist.checked(ACTIONS)
    password = dist.remote("stage")
    saved = False
    try:
        print(
            "Copia di ripristino e trasferimento verificati. Attivazione in corso.",
            flush=True,
        )
        dist.remote("activate")
        print("Collaudo del sito HTTPS in un browser isolato.", flush=True)
        check = subprocess.run(
            ["node", "hosting/tests/online.mjs"],
            input=password,
            capture_output=True,
            timeout=210,
        )
        phases = (
            "Passaggio automatico",
            "Pagina riservata",
            "Risorse protette",
            "Accesso alla postazione",
            "Barra dei menu",
            "Integrità delle risorse",
            "Apertura del laboratorio",
            "Uscita da tutte",
            "Accesso, ",
            "Confronto ",
            "Reindirizzamento HTTPS",
        )
        for line in (check.stdout + b"\n" + check.stderr).splitlines():
            message = line.decode(errors="replace")
            if (
                password not in line
                and message.startswith(phases)
                and len(message) < 140
            ):
                print(message, flush=True)
        require(check.returncode == 0, "Collaudo online non riuscito.")
        key("--salva", password)
        saved = True
        key("--verifica")
        print(
            "Sito online verificato · credenziale nel Portachiavi del Mac", flush=True
        )
    finally:
        del password
        if not saved and dist.activating:
            print("Ripristino della pagina precedente in corso.", flush=True)
            dist.remote("restore")
            print("Impronte della pagina precedente ripristinate.", flush=True)


def update(dist):
    # La migrazione iniziale è vincolata ai digest di due file in remote.py.
    # La chiave locale non viene letta o trasmessa.
    dist.checked(UPDATE)
    dist.remote("update-stage")
    print("Nuova versione preparata nell’area privata.", flush=True)
    confirmed = False
    try:
        dist.remote("update-activate")
        check = subprocess.run(
            ["node", "hosting/tests/public.mjs"], capture_output=True, timeout=150
        )
        require(check.returncode == 0, "Verifica dell’accesso riservato non riuscita.")
        dist.remote("update-check")
        confirmed = True
        print("Aggiornamento verificato · HTTPS, accesso riservato e inventario corrispondenti.", flush=True)
    finally:
        if not confirmed and dist.activating:
            print("Verifica non conclusa, controllo della versione precedente.", flush=True)
            dist.remote("update-restore")
            print("Versione precedente verificata.", flush=True)


def main():
    parser = argparse.ArgumentParser()
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument(
        "--pubblica",
        action="store_true",
        help="Prima installazione verificata su incastro.insegnai.ch",
    )
    mode.add_argument("--aggiorna", metavar="SHA256", help="Impronta verificata dell’inventario già installato")
    args = parser.parse_args()
    os.chdir(ROOT)
    os.umask(0o077)
    subprocess.run(["node", "hosting/build.mjs"], check=True)
    dist = Distribution(args.aggiorna)
    if args.pubblica:
        deploy(dist)
    elif args.aggiorna:
        update(dist)
    else:
        dist.checked(ACTIONS)
        print("Controllo locale concluso senza trasferimenti.")


if __name__ == "__main__":
    try:
        main()
    except (ValueError, RuntimeError) as exc:
        print(str(exc)[:140], file=sys.stderr)
        sys.exit(1)
    except Exception as exc:
        print("Operazione interrotta · " + type(exc).__name__, file=sys.stderr)
        sys.exit(1)
