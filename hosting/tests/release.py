"""Prova dell'installazione in una home temporanea con soli dati sintetici."""

import argparse
import io
import os
from pathlib import Path
import re
import subprocess
import sys
import tempfile
import json
import shutil
from unittest.mock import patch
import contextlib

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "deploy"))
import release
import remote


def test(previous_build=None):
    os.chdir(release.ROOT)
    package = release.Distribution()
    with tempfile.TemporaryDirectory() as folder:
        home = Path(folder).resolve()
        root = home / "sites" / remote.SITE
        private = home / ".incastro-private"
        root.mkdir(parents=True)
        original = {name: ("Prova " + name).encode() for name in remote.ORIGINAL}
        for name, content in original.items():
            (root / name).write_bytes(content)

        # Solo nella simulazione, le impronte del segnaposto sono sintetiche.
        def run(action, payload=b"", error=None):
            source = package.commands[action]
            for name, fingerprint in remote.ORIGINAL.items():
                source = source.replace(fingerprint, remote.digest(original[name]))
            result = subprocess.run(
                ["/bin/sh", "-c", source],
                input=payload,
                capture_output=True,
                env={**os.environ, "HOME": str(home)},
            )
            if error:
                assert (
                    result.returncode != 0
                    and b"incastro-stop-" + error in result.stderr
                )
                return
            assert result.returncode == 0
            return result.stdout

        run("stage", package.payload[:10], error=b"transfer")
        # Una transazione incompleta non impedisce una nuova installazione.
        package = release.Distribution()
        secret = run("stage", package.payload)
        assert re.fullmatch(rb"[a-zA-Z0-9_-]{24}", secret)
        assert {f.name: f.read_bytes() for f in root.iterdir()} == original
        assert run("activate") == b""
        assert (root / "index.php").read_bytes() == (
            release.OUTPUT / "server/index.php"
        ).read_bytes()
        assert (root / ".htaccess").read_bytes() == (
            release.OUTPUT / "server/htaccess"
        ).read_bytes()
        assert not (root / "index.html").exists()
        assert (private / "current/app/index.html").read_bytes() == (
            release.OUTPUT / "app/index.html"
        ).read_bytes()
        assert (private / "data/access.json").stat().st_mode & 0o077 == 0
        assert not any(secret in p.read_bytes() for p in home.rglob("*") if p.is_file())
        run("stage", package.payload, error=b"inventory")

        # Una seconda compilazione simulata, nello stesso ambiente privato.
        initial = package
        active = (private / "current").resolve()
        current = {item.relative_to(active).as_posix(): item.read_bytes()
                   for item in active.rglob("*") if item.is_file()}
        source = remote.content_id(current)
        saved = (private / "data/access.json").read_bytes()
        assert (active / "site/index.html").read_bytes() == (release.OUTPUT / "site/index.html").read_bytes()
        for key in ("server/access.php", "server/mcp.php", "server/limits.php", "login/marchio.svg", "login/index.html"):
            with_error = {**current, key: current[key] + b" "}
            try:
                remote.check_update(current, with_error)
            except ValueError as err:
                assert str(err) == "server-change"
            else:
                raise AssertionError("Modifica inattesa all'accesso non respinta.")

        if previous_build:
            # Riproduce la migrazione dalla build precedente, senza dati
            # dell'account. La simulazione lavora solo nella home temporanea.
            old = {f.relative_to(previous_build).as_posix(): f.read_bytes()
                   for f in previous_build.rglob("*") if f.is_file() and not f.is_symlink()}
            old["deploy/provision.php"] = current["deploy/provision.php"]
            old_id = remote.content_id(old)
            assert old_id != source
            remote.check_update(old, current)
            for key in ("server/access.php", "server/mcp.php", "login/index.html"):
                for src, dst in (({**old, key: old.get(key, b"") + b" "}, current),
                                 (old, {**current, key: current[key] + b" "})):
                    try:
                        remote.check_update(src, dst)
                    except ValueError as err:
                        assert str(err) == "server-change"
                    else:
                        raise AssertionError("Impronta inattesa accettata nella migrazione.")
            before = private / "releases" / old_id
            for name, data in old.items():
                (before / name).parent.mkdir(mode=0o700, parents=True, exist_ok=True)
                (before / name).write_bytes(data)
            before.chmod(0o700)
            link = private / "current"
            link.unlink()
            link.symlink_to(before.relative_to(private))
            package = release.Distribution(old_id)
            assert run("update-stage", package.payload) == b""
            assert link.resolve() == before
            assert run("update-activate") == run("update-check") == b""
            assert link.resolve() == active
            assert run("update-restore") == b""
            assert link.resolve() == before
            assert (private / "data/access.json").read_bytes() == saved
            link.unlink()
            link.symlink_to(active.relative_to(private))
            print("Transizione dal sito esistente e ripristino verificati per", old_id)

        staged = home / "prova-aggiornamento"
        shutil.copytree(release.OUTPUT, staged)
        html = staged / "app/index.html"
        html.write_bytes(html.read_bytes() + b"\n")
        manifest = staged / "app/manifest.json"
        index = json.loads(manifest.read_bytes())
        index["assets"]["index.html"] = {"bytes": html.stat().st_size,
                                             "sha256": remote.digest(html.read_bytes())}
        manifest.write_text(json.dumps(index))
        with patch.object(release, "OUTPUT", staged):
            package = release.Distribution("0"*64)
            run("update-stage", package.payload, error=b"other-release")
            package = release.Distribution(source)
        assert run("update-stage", package.payload) == b""
        assert active == (private / "current").resolve()
        # Un cambiamento concorrente deve impedire la sostituzione.
        previous = active / "app/index.html"
        previous.write_bytes(previous.read_bytes() + b" ")
        run("update-activate", error=b"other-release")
        previous.write_bytes(current["app/index.html"])
        assert run("update-activate") == b""
        assert run("update-check") == b""
        assert (private / "current/app/index.html").read_bytes() == html.read_bytes()
        assert (private / "data/access.json").read_bytes() == saved
        assert run("update-restore") == b""
        assert run("update-restore") == b""
        assert (private / "current").resolve() == active
        assert (private / "data/access.json").read_bytes() == saved
        print("Aggiornamento, controllo concorrenza, credenziale invariata e ripristino verificati.")
        updated = package
        package = initial
        with (root / "index.php").open("ab") as out:
            out.write(b"cambiamento")
        run("restore", error=b"external-change")
        (root / "index.php").write_bytes(
            (release.OUTPUT / "server/index.php").read_bytes()
        )
        assert run("restore") == b""
        assert {f.name: f.read_bytes() for f in root.iterdir()} == original
        assert (
            not os.path.lexists(private / "current")
            and not (private / "data/access.json").exists()
        )
        print(
            "Trasferimento troncato, modifica concorrente, attivazione e ripristino verificati."
        )

    # Simula un rifiuto del controllo. Nessuna invocazione SSH è ammessa.
    with patch.object(
        release.subprocess,
        "run",
        return_value=subprocess.CompletedProcess([], 1, b"", b""),
    ) as process:
        for action in release.ACTIONS + release.UPDATE:
            with contextlib.redirect_stdout(io.StringIO()):
                try:
                    (updated if action in release.UPDATE else package).remote(action)
                    raise AssertionError("Controllo privacy saltato")
                except ValueError:
                    pass
        assert len(process.call_args_list) == len(release.ACTIONS + release.UPDATE)
        assert all(
            str(release.GUARD) in call.args[0] for call in process.call_args_list
        )
    print("Verificato il blocco di ogni invio se il controllo privacy fallisce.")


if __name__ == "__main__":
    cli = argparse.ArgumentParser()
    cli.add_argument("--precedente", type=Path, help="Build verificata precedente")
    test(cli.parse_args().precedente)
