"""Installazione e aggiornamento protetto. Letto e verificato da release.py."""

import fcntl
import hashlib
import io
import os
import re
import subprocess
import sys
import tarfile
import tempfile
from pathlib import Path

SITE = "incastro.insegnai.ch"
HOME = Path.home().resolve()
ROOT = HOME / "sites" / SITE
PRIVATE = HOME / ".incastro-private"
DATA = PRIVATE / "data"
CURRENT = PRIVATE / "current"
BACKUP = PRIVATE / "pagina-precedente"
ORIGINAL = {
    "index.html": "b4d5e9dde0b9241d320e22ee26124e84ced020d193c2f391dcc1768a37af66e3",
    ".htaccess": "5ee2e5bcce8faae5d0acead6c6f676174634dc95c2a1bae1ead28d6609f4c034",
    ".user.ini": "85d014fdd1666e45aa346a0fe409ca64cc6e349705253908c2aa0d4aa97c9a97",
    ".infomaniak-maintenance.html": "6291ea57c10379071bdb7d5ccbbe5e113e3f529c51fa8e1520089b350fc0ed0a",
}
ACCESS = DATA / "access.json"
MAX_SIZE = 32 * 1024 * 1024
entrypoints = {"index.php": "server/index.php", ".htaccess": "server/htaccess"}

# Transizione circoscritta dalla pagina di solo accesso alla presentazione.
# Per entrambi i file sono fissate le impronte prima e dopo. Tutto il resto
# del login, i file di Apache, i limiti e il provisioning restano identici.
PUBLIC_TRANSITION = {
    "server/access.php": (
        "2186c464aa627996258ea237f9131199413aa3b05945f4e440c89713a6a1629a",
        "8e10a5dc970c3aa8dc8bb8a9552902e05195a3af9395941592cc3b18970221dd",
    ),
    "login/marchio.svg": (
        "d5ffc5ec684c171705b5f6bd9fdf84ec8b824ea420c1a03ce34096f0ec617dec",
        "fd44708fd0119c6c3b0f6eb31c87c5f27855289f27ab0576bc47b52e5bb38ec9",
    ),
}
# Il cambio di router, il nuovo endpoint e la conservazione del frammento
# al login sono vincolati alle versioni verificate, inclusa la prima installazione.
MCP_TRANSITION = {
    "server/access.php": (
        "8e10a5dc970c3aa8dc8bb8a9552902e05195a3af9395941592cc3b18970221dd",
        "4b3f1d92c81435eb7d8a72822fd5c20e822f7c45858856e96ce8bba2ebc40afe",
    ),
    "server/mcp.php": (
        None,
        "38b2adb61abe479cc6451195cddbbb6a34c4b4e8bc2a1cb86616f72e8ba6e770",
    ),
    "login/accesso.js": (
        "ed4d4775803bf9da5f6d155e83adc1f455db8314d99f90c59073d0c2de70b1b9",
        "fbee695dba4c68385f72ec68d6974f26031d50dfd7df8d4a4968844cdfef31a7",
    ),
    "login/index.html": (
        "063324e96650280fc3af6b7fcd1c44c6222c8776554694c6492652ec8e70eb0b",
        "a00b3a5822000cff7d4952f791f6d511f20f6f869a6d89ea8ca60a0e66474979",
    ),
}
# Dalla versione MCP in esercizio alla 2.1.0. Il router ammette il CSS
# della sessione, MCP accetta posa e inserti e il login mostra la versione.
WORKFLOW_210_TRANSITION = {
    "server/access.php": (
        "4b3f1d92c81435eb7d8a72822fd5c20e822f7c45858856e96ce8bba2ebc40afe",
        "baa8e8434831f06189ae9f80a3b6eab39a03b1e3dc17fac5b2e4213f1ed98e04",
    ),
    "server/mcp.php": (
        "38b2adb61abe479cc6451195cddbbb6a34c4b4e8bc2a1cb86616f72e8ba6e770",
        "68c7cfdb85b869b6531ab694b0410f208a7c0193cfa96bd01b4f8a30988c86ad",
    ),
    "login/index.html": (
        "a00b3a5822000cff7d4952f791f6d511f20f6f869a6d89ea8ca60a0e66474979",
        "a6b83db3b360d5427943e1357ae946c9d4a5dd3d30f158daa9bc0c88578c3c25",
    ),
}
SITE_NAME = (
    r"site/(?:index\.html|guida/index\.html|OFL-Atkinson\.txt|LICENSE-three\.txt"
    r"|favicon\.(?:svg|ico)|favicon-(?:16|32|48)\.png|apple-touch-icon\.png"
    r"|viste/[a-z0-9-]+\.webp|guida/viste/[a-z0-9-]+\.png)"
)


def check(condition, reason):
    if not condition:
        raise ValueError(reason)


def digest(data):
    return hashlib.sha256(data).hexdigest()


def directory(path):
    path.mkdir(mode=0o700, exist_ok=True)
    check(
        path.is_dir()
        and not path.is_symlink()
        and path.stat().st_uid == os.getuid()
        and path.stat().st_mode & 0o077 == 0,
        "permissions",
    )


def read(path):
    check(path.is_file() and not path.is_symlink(), "file")
    return path.read_bytes()


def write(path, data):
    with path.open("xb") as out:
        out.write(data)
    check(read(path) == data, "write")


def publish_file(name, data, mode):
    # Il temporaneo non è mai leggibile via web.
    with tempfile.NamedTemporaryFile(dir=PRIVATE, delete=False) as out:
        out.write(data)
        os.fchmod(out.fileno(), mode)
    check(read(Path(out.name)) == data, "copy")
    os.replace(out.name, ROOT / name)


def original(base):
    check({x.name for x in base.iterdir()} == set(ORIGINAL), "inventory")
    for name, expected in ORIGINAL.items():
        check(digest(read(base / name)) == expected, "original")


def before():
    original(ROOT)
    check(
        not os.path.lexists(CURRENT) and not os.path.lexists(ACCESS), "already-active"
    )


def unpack(payload, release, expected):
    check(0 < len(payload) <= MAX_SIZE and digest(payload) == expected, "transfer")
    files = {}
    size = 0
    with tarfile.open(fileobj=io.BytesIO(payload), mode="r:gz") as tar:
        for member in tar:
            name = member.name
            check(
                member.isreg()
                and not member.linkname
                and (re.fullmatch(
                    r"(?:app/(?:assets/)?|login/|server/|deploy/)[a-zA-Z0-9][a-zA-Z0-9.-]*",
                    name,
                ) or re.fullmatch(SITE_NAME, name))
                and name not in files
                and member.size > 0
                and member.mode == 0o600,
                "member",
            )
            size += member.size
            check(size <= MAX_SIZE and len(files) < 180, "size")
            files[name] = tar.extractfile(member).read()
            check(len(files[name]) == member.size, "truncated")
    if not os.path.lexists(release):
        folder = Path(tempfile.mkdtemp(dir=release.parent))
        for name, content in files.items():
            item = folder / name
            item.parent.mkdir(parents=True, exist_ok=True)
            write(item, content)
        folder.rename(release)
    directory(release)
    present = {}
    for item in release.rglob("*"):
        check(not item.is_symlink(), "link")
        if not item.is_dir():
            present[item.relative_to(release).as_posix()] = read(item)
    check(files == present, "unpack")
    for name in files:
        if name.endswith(".php"):
            result = subprocess.run(
                ["php", "-l", str(release / name)], capture_output=True
            )
            check(result.returncode == 0, "php-lint")
    return files


def stage(release, transaction, fingerprint):
    before()
    directory(BACKUP)
    for name in ORIGINAL:
        if not os.path.lexists(BACKUP / name):
            write(BACKUP / name, read(ROOT / name))
    original(BACKUP)
    check(not os.path.lexists(transaction), "transaction")
    directory(transaction)
    files = unpack(sys.stdin.buffer.read(MAX_SIZE + 1), release, fingerprint)
    # Verifichiamo nuovamente i file prima di attivarli.
    write(transaction / "inventory", inventory(files))
    result = subprocess.run(
        ["php", str(release / "deploy/provision.php"), str(transaction), SITE],
        capture_output=True,
    )
    check(
        result.returncode == 0
        and re.fullmatch(b"[A-Za-z0-9_-]{24}", result.stdout)
        and read(transaction / "pending.json"),
        "provision",
    )
    sys.stdout.buffer.write(result.stdout)


def inventory(files):
    return "".join(
        digest(files[name]) + " " + name + "\n" for name in sorted(files)
    ).encode()


def verify_release(release, transaction):
    directory(release)
    directory(transaction)
    files = {}
    for path in release.rglob("*"):
        check(not path.is_symlink(), "link")
        if not path.is_dir():
            files[path.relative_to(release).as_posix()] = read(path)
    check(inventory(files) == read(transaction / "inventory"), "changed")
    original(BACKUP)
    return files


def activate(release, transaction):
    before()
    files = verify_release(release, transaction)
    pending = transaction / "pending.json"
    write(transaction / "active", digest(read(pending)).encode())
    pending.rename(ACCESS)
    CURRENT.symlink_to(release.relative_to(PRIVATE), target_is_directory=True)
    for name, source in entrypoints.items():
        publish_file(name, files[source], 0o644)
    check(digest(read(ROOT / "index.html")) == ORIGINAL["index.html"], "changed")
    (ROOT / "index.html").rename(transaction / "placeholder")
    check(
        CURRENT.resolve() == release
        and all(
            read(ROOT / name) == files[source] for name, source in entrypoints.items()
        ),
        "activate",
    )


def restore(release, transaction):
    files = verify_release(release, transaction)
    if not os.path.lexists(transaction / "active"):
        before()
        return
    if os.path.lexists(CURRENT):
        check(CURRENT.is_symlink() and CURRENT.resolve() == release, "other-release")
    if os.path.lexists(ACCESS):
        check(
            digest(read(ACCESS)).encode() == read(transaction / "active"),
            "other-access",
        )
    check(
        {x.name for x in ROOT.iterdir()} <= set(ORIGINAL) | {"index.php"}, "inventory"
    )
    for name in set(ORIGINAL) | {"index.php"}:
        path = ROOT / name
        if os.path.lexists(path):
            content = read(path)
            check(
                (name in ORIGINAL and digest(content) == ORIGINAL[name])
                or (name in entrypoints and content == files[entrypoints[name]]),
                "external-change",
            )
        else:
            check(name in ("index.php", "index.html"), "external-change")
    for name in ["index.html", ".htaccess"]:
        publish_file(name, read(BACKUP / name), 0o644)
    if (ROOT / "index.php").exists():
        (ROOT / "index.php").rename(transaction / "retired.php")
    if CURRENT.is_symlink():
        CURRENT.unlink()
    if ACCESS.exists():
        ACCESS.rename(transaction / "retired.json")
    before()


def content_id(files):
    # Stesso ordine e formato di LC_ALL=C sort seguito da sha256sum.
    return digest("".join(digest(files[k]) + "  " + k + "\n" for k in sorted(files)).encode())


def active_files():
    check(CURRENT.is_symlink(), "inactive")
    link = os.readlink(CURRENT)
    check(re.fullmatch(r"releases/[a-f0-9]{64}", link), "release-link")
    base = PRIVATE / link
    check(base.resolve() == base and base.is_dir(), "release-path")
    check({p.name for p in ROOT.iterdir()} == (set(ORIGINAL) - {"index.html"}) | {"index.php"}, "web-root")
    check(ACCESS.is_file() and not ACCESS.is_symlink() and ACCESS.stat().st_mode & 0o077 == 0, "credentials")
    files = {}
    for item in base.rglob("*"):
        check(not item.is_symlink(), "link")
        if not item.is_dir():
            files[item.relative_to(base).as_posix()] = read(item)
    for name, source in entrypoints.items():
        check(read(ROOT / name) == files[source], "entrypoint")
    return link, files


def check_update(current, files):
    stable = {k for k in set(current) | set(files) if not k.startswith(("app/", "site/"))}
    changed = {k for k in stable if current.get(k) != files.get(k)}
    check({"site/index.html", "site/guida/index.html"} <= set(files), "missing-site")
    if not changed:
        check("site/index.html" in current, "server-change")
        return
    for transition in (MCP_TRANSITION, WORKFLOW_210_TRANSITION):
        if changed != set(transition):
            continue
        check("site/index.html" in current, "server-change")
        for k, pair in transition.items():
            previous = digest(current[k]) if k in current else None
            check(k in files and (previous, digest(files[k])) == pair, "server-change")
        return
    check(not any(k.startswith("site/") for k in current)
          and changed == set(PUBLIC_TRANSITION), "server-change")
    for k, pair in PUBLIC_TRANSITION.items():
        check(k in current and k in files and (digest(current[k]), digest(files[k])) == pair, "server-change")


def prepare_update(release, transaction, fingerprint, previous):
    old, current = active_files()
    check(content_id(current) == previous, "other-release")
    check(old != "releases/" + fingerprint, "already-active")
    check(not os.path.lexists(transaction), "transaction")
    original(BACKUP)
    files = unpack(sys.stdin.buffer.read(MAX_SIZE + 1), release, fingerprint)
    check_update(current, files)
    directory(transaction)
    write(transaction / "inventory", inventory(files))
    write(transaction / "previous", old.encode())


def switch_update(release, transaction, previous, action):
    files = verify_release(release, transaction)
    old = read(transaction / "previous").decode()
    check(re.fullmatch(r"releases/[a-f0-9]{64}", old), "previous")
    new = str(release.relative_to(PRIVATE))
    current, installed = active_files()
    if action == "update-check":
        check(current == new and files == installed, "verify-update")
        return
    if action == "update-restore":
        if current == old and content_id(installed) == previous:
            return
        check(current == new and files == installed, "other-release")
        saved = PRIVATE / old
        check(saved.resolve() == saved and saved.is_dir(), "previous")
        prior = {}
        for item in saved.rglob("*"):
            check(not item.is_symlink(), "link")
            if not item.is_dir():
                prior[item.relative_to(saved).as_posix()] = read(item)
        check(content_id(prior) == previous, "changed-previous")
        target, expected = old, prior
    else:
        check(current == old and content_id(installed) == previous, "other-release")
        target, expected = new, files
    pending = transaction / action
    pending.symlink_to(target, target_is_directory=True)
    check(os.readlink(CURRENT) == current, "other-release")
    os.replace(pending, CURRENT)
    link, installed = active_files()
    check(link == target and installed == expected, "activate")


def main():
    os.umask(0o077)
    action, fingerprint, stamp, *args = sys.argv[1:]
    updating = action in ("update-stage", "update-activate", "update-restore", "update-check")
    check(
        ((updating and len(args) == 1 and re.fullmatch("[a-f0-9]{64}", args[0]))
         or (not args and action in ("stage", "activate", "restore")))
        and re.fullmatch("[a-f0-9]{64}", fingerprint)
        and re.fullmatch("[0-9]{18,21}", stamp),
        "arguments",
    )
    check(
        ROOT.resolve() == ROOT and ROOT.is_dir() and ROOT.stat().st_uid == os.getuid(),
        "site",
    )
    directory(PRIVATE)
    with (PRIVATE / "installation.lock").open("a") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        for folder in (
            DATA,
            DATA / "sessions",
            PRIVATE / "releases",
            PRIVATE / "transactions",
        ):
            directory(folder)
        release = PRIVATE / "releases" / fingerprint
        transaction = PRIVATE / "transactions" / stamp
        if action == "update-stage":
            prepare_update(release, transaction, fingerprint, args[0])
        elif updating:
            switch_update(release, transaction, args[0], action)
        elif action == "stage":
            stage(release, transaction, fingerprint)
        elif action == "activate":
            activate(release, transaction)
        else:
            restore(release, transaction)


if __name__ == "__main__":
    try:
        main()
    except Exception as e:
        reason = (
            str(e)
            if type(e) is ValueError and re.fullmatch("[a-z-]{2,24}", str(e))
            else type(e).__name__
        )
        print("incastro-stop-" + reason, file=sys.stderr)
        sys.exit(1)
