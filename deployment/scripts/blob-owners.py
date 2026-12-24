"""Resolve release owners on the workstation. Never package the inventory in the VM cache."""
import json
from pathlib import Path
import runpy

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
PROTOCOL = runpy.run_path(str(HERE / "blob-protocol.py"))
require = PROTOCOL["require"]


def unique(pairs):
    fields = dict(pairs)
    require(len(fields) == len(pairs), "Duplicate inventory key")
    return fields


def owners(root=ROOT):
    inventory = json.loads((root / "nginx-routing/production.json").read_bytes(),
                           object_pairs_hook=unique)
    rows = inventory["services"]
    require(inventory["root"] == "/srv/world" and isinstance(rows, dict) and rows,
            "Invalid production inventory")
    ports = {}
    for name, row in rows.items():
        port = row["port"]
        require(PROTOCOL["service_key"](name) and row["mode"] == "api" and
                row["hostname"] == name + ".leikunx.com" and row["unit"] == name + ".service" and
                row["staticRoot"] == f"/srv/world/services/{name}/dist/client" and
                type(port) is int and 1024 <= port <= 65535 and port not in ports.values(),
                "Invalid service owner or conflicting port")
        ports[name] = port
    hosts = {row["hostname"] for row in rows.values()}
    for alias in inventory["frontends"]:
        host = alias["hostname"]
        require(alias["service"] in rows and isinstance(host, str) and host and host not in hosts,
                "Conflicting or unowned frontend")
        hosts.add(host)
    return ports


PORTS = owners()
