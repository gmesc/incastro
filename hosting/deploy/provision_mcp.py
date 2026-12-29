"""Attivazione iniziale MCP. Il materiale segreto nasce sul server.
Solo il segreto del client torna via SSH al Portachiavi, senza file intermedi.
"""
import re
import shlex
import subprocess
import sys
from release import ROOT, SSH, privacy, require

CLIENT = ROOT / "dist/IncastroMCP"
CREATE = """
from pathlib import Path
import hashlib, json, os, secrets, sys
os.umask(0o077)
base = Path.home() / ".incastro-private"
state = base / "data"
if (state.resolve() != state or not (state / "access.json").is_file()
    or not (base / "current/server/mcp.php").is_file()):
    sys.exit(2)
value = secrets.token_hex(32)
settings = {"digest": hashlib.sha256(value.encode()).hexdigest(), "key": secrets.token_hex(32)}
with (state / "mcp.json").open("x") as f:
    json.dump(settings, f)
    f.flush()
    os.fsync(f.fileno())
sys.stdout.write(value)
"""


def client(action, data=b""):
    result = subprocess.run([str(CLIENT), action], input=data, capture_output=True, timeout=60)
    require(result.returncode == 0 and not result.stdout,
            "Controlla la voce MCP nel Portachiavi. Operazione interrotta.")


def main():
    require(sys.argv[1:] in ([], ["--attiva"]), "Usa --attiva solo per la prima installazione.")
    require(not CLIENT.is_symlink() and CLIENT.is_file(), "Client locale mancante.")
    subprocess.run(["/usr/bin/codesign", "--verify", "--strict", str(CLIENT)],
                   check=True, capture_output=True)
    client("--collaudo")
    cmd = shlex.join(["python3", "-c", CREATE])
    privacy({"attiva-mcp.sh": cmd.encode()}, "configurazione MCP")
    if len(sys.argv) == 1:
        print("Simulazione conclusa. Nessuna scrittura remota.")
        return
    result = subprocess.run([*SSH, cmd], capture_output=True, timeout=45)
    require(result.returncode == 0 and re.fullmatch(rb"[0-9a-f]{64}", result.stdout),
            "Attivazione non eseguita o già effettuata. Verificare lo stato MCP.")
    client("--salva", result.stdout)
    print("Credenziale MCP separata nel Portachiavi del Mac.")


if __name__ == "__main__":
    try:
        main()
    except ValueError as exc:
        sys.exit(str(exc)[:160])
    except Exception as exc:
        sys.exit("Attivazione interrotta · " + type(exc).__name__)
