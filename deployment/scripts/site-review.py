"""Offline, reproducible declaration and original reviews for a single site's upgrade."""
import gzip
import io
import json
import os
from pathlib import Path
import re
import runpy
import secrets
import shlex
import tempfile

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
GUEST = runpy.run_path(str(HERE / "site-guest.py"))
REVIEW = runpy.run_path(str(HERE / "siming-review.py"))
git, require = REVIEW["git"], REVIEW["require"]
sha, canonical = GUEST["sha"], GUEST["canonical"]
INVENTORY = "nginx-routing/production.json"
SITES = "nginx-routing/nginx/sites-available/"
SCRIPTS = "deployment/scripts/"
# Scope is deliberately narrower than everything accepted by nginx -t.
# Keep arbitrary modules, include files and new file writers out of this path.
SITE_DIRECTIVES = frozenset("""
    access_log add_header client_body_buffer_size client_max_body_size default_type error_page
    etag gunzip gzip gzip_static gzip_vary if limit_req limit_req_status listen location
    proxy_buffering proxy_connect_timeout proxy_hide_header proxy_http_version proxy_intercept_errors
    proxy_next_upstream proxy_pass proxy_pass_request_headers proxy_read_timeout proxy_send_timeout
    proxy_set_header proxy_ssl_server_name proxy_ssl_trusted_certificate proxy_ssl_verify
    proxy_ssl_verify_depth return root sendfile server_name set ssl_certificate ssl_certificate_key
    ssl_protocols ssl_session_cache ssl_session_timeout try_files types
    application/octet-stream image/webp model/gltf-binary
""".split())


def sources(native):
    layout, unpack = GUEST["profile"](native.service, native.receivers()[-1])
    host, hook = layout["host"], layout["hook"]
    files = {host: SITES + host, hook: SCRIPTS + hook}
    files.update({unit: "nginx-routing/systemd/" + unit for unit in layout["units"]})
    return layout, files, unpack


def status(native, control, destination):
    """Read only public pins and the durable decision, even after a withdrawal."""
    _, _, suffix = native.start.partition(" <<'")
    end = suffix.split("'", 1)[0]
    host = native.service + ".leikunx.com"
    body = native.start + f"""
python3 -IB - "$base" "$current" <<'SITE_STATE'
import hashlib, json, os, re, sys
from pathlib import Path
base, current = map(Path, sys.argv[1:])
print("SITE_SHA256", hashlib.sha256(Path("/etc/nginx/sites-available/{host}").read_bytes()).hexdigest())
for link in (current, current.with_name(current.name + "-previous")):
    if os.path.lexists(link):
        target = link.readlink()
        if target.parent != base or not re.fullmatch("[0-9a-f]{{40}}", target.name):
            raise ValueError("Unexpected release link")
        print(link.name, target.name)
    else:
        print(link.name, "none")
for revision in ("{native.expected}", "{native.revision}"):
    meta = base / ".deploy" / revision
    if meta.exists():
        receipt = (meta / "archive.sha256").read_text().strip()
        if not re.fullmatch("[0-9a-f]{{64}}", receipt):
            raise ValueError("Invalid receipt")
        print("INSTALLED", revision, receipt, hashlib.sha256((meta / "SHA256SUMS").read_bytes()).hexdigest())
ledger = base / ".deploy/.site-{native.revision}"
if os.path.lexists(ledger):
    state = json.loads((ledger / "state.json").read_bytes())
    if not re.fullmatch("[a-z_]+", state["state"]) or not re.fullmatch("[0-9a-f]{{64}}", state["proof"]):
        raise ValueError("Invalid site operation record")
    print("SITE_STATE", state["state"], state["proof"])
else:
    print("SITE_STATE absent")
SITE_STATE
echo "SITE_STATUS_OK {native.sha}"
{end}
"""
    with tempfile.TemporaryDirectory() as folder:
        script = Path(folder) / "site-status.sh"
        script.write_text(body, encoding="ascii", newline="\n")
        result = control["COMMON"]["remote"](script)
        rows = result.splitlines()
        service = re.escape(native.service)
        oid, digest = "[0-9a-f]{40}", "[0-9a-f]{64}"
        require(5 <= len(rows) <= 7 and re.fullmatch("SITE_SHA256 " + digest, rows[0])
                and re.fullmatch(service + " (none|" + oid + ")", rows[1])
                and re.fullmatch(service + "-previous (none|" + oid + ")", rows[2])
                and all(re.fullmatch(f"INSTALLED ({native.expected}|{native.revision}) {digest} {digest}", row)
                        for row in rows[3:-2])
                and len({row.split()[1] for row in rows[3:-2]}) == len(rows) - 5
                and re.fullmatch(f"SITE_STATE (absent|[a-z_]+ {digest})", rows[-2])
                and rows[-1] == "SITE_STATUS_OK " + native.sha, "Incomplete site status")
        with os.fdopen(control["COMMON"]["journal_fd"](destination, "new"), "wb") as out:
            out.write(result.encode("ascii"))
            out.flush()
            os.fsync(out.fileno())
        print(result, flush=True)


def unchanged(args, native, data, *, installer=False):
    """The ordinary upgrade route has no authority to change host controls."""
    layout, files, _ = sources(native)
    require(not git(args.release_checkout, "diff", "--no-ext-diff", "--no-textconv", "--name-only",
                    args.previous, args.revision, "--", *files.values()),
            "A prepared application release cannot change host controls")
    if installer:
        files[layout["installer"]] = SCRIPTS + layout["source"]
    check_archive(data, args.release_checkout, files)
    return layout


def check_archive(data, checkout, files):
    import tarfile
    expected = {"deploy/" + key: path for key, path in files.items()}
    pending = set(expected)
    with tarfile.open(fileobj=io.BytesIO(data), mode="r|gz") as archive:
        for member in archive:
            if member.name not in expected:
                continue
            path = expected[member.name]
            require(member.name in pending, "Duplicate deployment file " + path)
            pending.remove(member.name)
            require(member.isfile() and 0 < member.size <= 1024 * 1024
                    and archive.extractfile(member).read() == (checkout / path).read_bytes(),
                    "Mismatched deployment file " + path)
    require(not pending, "Missing deployment controls")


def file_at(root, revision, path, mode="100644"):
    entry = git(root, "ls-tree", "-z", revision, "--", path)
    require(entry.startswith((mode + " blob ").encode()) and entry.endswith(b"\t" + path.encode() + b"\0"),
            "Unexpected mode or missing control " + path)
    return git(root, "cat-file", "blob", revision + ":" + path)


def site_boundary(data, host, aliases):
    """Freeze listeners, TLS, other virtual hosts, upstreams and write destinations.

    Only the inventory's existing Nginx layout is supported. This is a scope
    check. The guest still runs nginx -t on the actual installed configuration.
    """
    tokens = re.findall(r'''"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|#[^\n]*|[{};]|[^\s{};#'"]+''',
                        data.decode("utf-8"))
    outside, blocks, current, statement, pinned, targets = [], [], [], [], [], set()
    depth = 0
    for token in tokens:
        if token.startswith("#"):
            continue
        if token == "}":
            require(depth > 0 and not statement, "Invalid Nginx block")
            depth -= 1
            if depth == 0:
                if current[0] == ("server", "{"):
                    names = [row for row in current if row[0] == "server_name"]
                    require(len(names) == 1 and len(names[0]) == 3 and names[0][1] in {host, *aliases},
                            "Unowned virtual host")
                    blocks.append(tuple(current if names[0][1] != host else pinned))
                current, pinned = [], []
            else:
                current.append(("}",))
            continue
        statement.append(token)
        if token not in (";", "{"):
            continue
        row = tuple(statement)
        statement = []
        key = row[0]
        if not depth:
            require((key in ("server", "map") and token == "{") or
                    (key == "limit_req_zone" and token == ";"), "Unexpected global Nginx directive")
            outside.append(row)
        elif current[0][0] == "server":
            require(key in SITE_DIRECTIVES, "Unsupported Nginx directive")
            if key in ("listen", "server_name", "set") or key.startswith("ssl_"):
                pinned.append(row)
            if key in ("root", "proxy_pass", "proxy_ssl_trusted_certificate"):
                targets.add(row)
            require(key != "access_log" or row == ("access_log", "off", ";"),
                    "Nginx write path is outside site scope")
        else:
            require(key != "include" and token == ";", "Unsupported map entry")
        if token == "{":
            depth += 1
        if depth:
            current.append(row)
    require(not depth and not statement and blocks, "Incomplete Nginx configuration")
    return outside, blocks, targets


def inventory(data, layout, unique):
    doc = json.loads(data, object_pairs_hook=unique)
    owner = layout["service"]
    row = doc["services"][owner]
    aliases = [e for e in doc["frontends"] if e["service"] == owner]
    units = [row["unit"]] + ([row["social"]["unit"]] if "social" in row else [])
    require(doc["root"] == "/srv/world" and row["hostname"] == layout["host"]
            and row["data"] == "/var/lib/" + owner and sorted(units) == layout["units"],
            "Inventory and native controls disagree")
    return row, aliases


def derive(args, native, control):
    """Reconstruct the old receipt and the new native package before review."""
    root, old, new = args.release_checkout, args.previous, args.revision
    tools = REVIEW["checkout_id"](ROOT)
    patch = REVIEW["scope"](root, old, new, args.reviewed_main)
    layout, files, unpack = sources(native)
    host, script = layout["host"], layout["installer"]
    require(args.site_change == host and native.service == args.service, "Wrong owner or site")
    require(GUEST["SHA"].fullmatch(args.installed_archive) and GUEST["SHA"].fullmatch(args.installed_manifest),
            "Pin both installed receipts")
    files[script] = SCRIPTS + layout["source"]
    unique = control["OWNERS"]["unique"]
    registered = file_at(ROOT, tools, INVENTORY)
    require(registered == (ROOT / INVENTORY).read_bytes(), "Uncommitted routing inventory")
    selected = inventory(registered, layout, unique)
    releases, sites = {}, {}
    for rev in (old, new):
        require(inventory(file_at(root, rev, INVENTORY), layout, unique) == selected,
                "Site ownership or unit layout changed")
        require(file_at(root, rev, "nginx-routing/nginx/sites-enabled/" + host, "120000")
                == ("../sites-available/" + host).encode(), "Different enabled site")
        controls = {}
        for name, path in files.items():
            data = file_at(root, rev, path, "100755" if path.endswith(".sh") else "100644")
            if name == host:
                sites[rev] = data
            if rev == new:
                require(data == (root / path).read_bytes() == (ROOT / path).read_bytes(),
                        "Application, tool or installer drift")
                if name == script:
                    require(b"--check-site" in data, "Candidate lacks the read-only activation checks")
            controls[name] = sha(data)
        releases[rev] = dict(controls=controls)
    changed = {name for name in files if releases[old]["controls"][name] != releases[new]["controls"][name]}
    require(changed - {script} == {host}, "Only the declared site may change")
    aliases = [e["hostname"] for e in selected[1]]
    boundary = site_boundary(sites[old], host, aliases)
    require(boundary == site_boundary(sites[new], host, aliases),
            "The change affects listeners, TLS, another host or control paths")
    fallback_path = "/srv/world/services/" + args.service + "-previous/dist/client"
    fallback = ("root", fallback_path, ";") in boundary[2]
    require(args.installed_prior == "none" or
            (fallback and GUEST["OID"].fullmatch(args.installed_prior) and args.installed_prior not in (old, new)),
            "Unexpected prior release or fallback layout")
    core = GUEST["CORE"]
    require(not args.baseline_service.is_symlink(), "Use the verified replay directory")
    old_service = args.baseline_service.resolve(strict=True)
    core["trusted"](old_service, directory=True)
    require(json.loads((old_service / "package.json").read_bytes())["name"] == args.service and
            json.loads((old_service / "version.json").read_bytes())["commitId"] == old,
            "Wrong baseline service or revision")
    previous = core["hashes"](old_service, "release/")
    previous.update({"deploy/" + name: value for name, value in releases[old]["controls"].items()})
    require(sha(core["manifest"](previous)) == args.installed_manifest, "Local replay differs from installed manifest")
    releases[old].update(archive=args.installed_archive, manifest=args.installed_manifest)
    with tempfile.TemporaryDirectory() as folder:
        dest = Path(folder).resolve()
        digests = unpack(io.BytesIO(b"".join(native.parts)), dest, new, old_service)
        manifest = (dest / core["MANIFEST"]).read_bytes()
        releases[new].update(archive=native.sha, manifest=sha(manifest))
        GUEST["verify_payload"](dict(releases=releases), digests, manifest, new)
        backup = any(b"game.sqlite" in file.read_bytes() for base in (old_service, dest / "release")
                     for file in (base / "source-code/backend-service").glob("*.ts"))
    programs = {}
    for name in (*native.receivers(), "site-guest.py", "blob-stage-guest.py"):
        data = git(ROOT, "cat-file", "blob", tools + ":" + SCRIPTS + name)
        require((HERE / name).read_bytes() == data, "Tool bytes differ from committed receiver")
        programs[name] = sha(data)
    tree, previous_tree = git(root, "rev-parse", new + "^{tree}", old + "^{tree}").decode().splitlines()
    return dict(version=1, layout=layout, prior=args.installed_prior, fallback=fallback, backup=backup,
                previous=old, revision=new, siming=args.siming, mode=args.reviewed_main, tools=tools,
                tree=tree, previousTree=previous_tree, patch=patch, programs=programs, releases=releases,
                size=sum(map(len, native.parts)),
                logs=REVIEW["check_logs"](args.archive))


class SiteReview:
    """One immutable proof follows the archive through cache, import and approval."""
    def __init__(self, args, native, control):
        self.native, self.control = native, control
        self.root, self.archive = args.release_checkout, args.archive
        self.digest, self.last_main = native.sha, None
        self.site_plan = plan = derive(args, native, control)
        self.plan_file = args.write_site_plan or args.site_plan
        self.application_review = native.application_review
        if self.application_review:
            self.build = REVIEW["build_identity"](args, self.digest, plan["patch"])
            plan["build"] = REVIEW["build_proof"](self.archive, self.build)
        self.plan_sha = sha(canonical(plan))
        require(not any(self.plan_file.resolve().is_relative_to(tree) for tree in (self.root, ROOT)),
                "Keep the declaration outside checkouts")
        if args.write_site_plan:
            with self.plan_file.open("xb") as out:
                out.write(canonical(plan))
            print("Site declaration", self.plan_sha, "requires independent reviews")
            return
        self.records = dict(quality=args.quality_record, producer=args.producer_record)
        self.proof = self.evidence()
        self.proof_hash = sha(canonical(self.proof))

    def evidence(self):
        plan = self.site_plan
        require(self.plan_file.is_file() and not self.plan_file.is_symlink()
                and self.plan_file.read_bytes() == canonical(plan),
                "Site declaration differs from the reviewed inputs")
        require(REVIEW["checkout_id"](ROOT) == plan["tools"] and
                REVIEW["checkout_id"](self.root) == plan["revision"], "Changed release or tools")
        if self.application_review:
            require(REVIEW["build_proof"](self.archive, self.build) == plan["build"], "Build proof changed")
        require(REVIEW["check_logs"](self.archive) == plan["logs"] and not self.archive.is_symlink()
                and self.archive.stat().st_size == plan["size"] and sha(self.archive.read_bytes()) == self.digest,
                "Changed logs or archive")
        checksum = self.archive.with_name(self.archive.name + ".sha256")
        require(not checksum.is_symlink() and checksum.read_text() == f"{self.digest}  {self.archive.name}\n",
                "Changed archive checksum")
        require(not os.path.samefile(*self.records.values()), "Use independent original records")
        proof = dict(plan=self.plan_sha)
        for role, path in self.records.items():
            require(path.is_file() and not path.is_symlink(), "Expected an original decision")
            raw = path.read_bytes()
            lines = [line for line in raw.decode("utf-8").splitlines() if line.strip()]
            if lines and lines[0].startswith("# "):
                lines.pop(0)
            if self.application_review:
                require(REVIEW["record"](path, role, plan["previous"], plan["revision"], plan["patch"]) == sha(raw),
                        "Original review changed")
                lines.pop(0)
            expected = " ".join(["SITE_REVIEW", role, "PASS", self.native.service, plan["layout"]["host"],
                                 plan["previous"], plan["revision"], plan["patch"], self.plan_sha])
            require(lines and lines[0] == expected and sum(s.lstrip().startswith("SITE_REVIEW") for s in lines) == 1,
                    "Missing or ambiguous " + role + " site approval")
            proof[role] = sha(raw)
        return proof

    def check(self, checkout, revision, expected, *, github, service, siming):
        plan = self.site_plan
        require(checkout == self.root and service == self.native.service and revision == plan["revision"]
                and expected in (plan["previous"], revision) and siming == (expected if self.application_review else plan["siming"])
                and self.evidence() == self.proof, "Release identity or original decisions changed")
        if self.application_review:
            tip = REVIEW["github_main"](checkout, github)
            REVIEW["forward"](checkout, plan["previous"], revision)
            REVIEW["forward"](checkout, revision, tip)
            if self.last_main is not None:
                REVIEW["forward"](checkout, self.last_main, tip)
        else:
            self.control["check_exact_main"](checkout, revision, service, None)
            tip = revision
        self.last_main = tip

    def prepare(self, *, rollback=False):
        native, plan = self.native, self.site_plan
        action = "rollback" if rollback else "activate"
        target = plan["previous" if rollback else "revision"]
        nonce = secrets.token_hex(16)
        pin = " ".join([action, self.proof_hash, nonce])
        markers = ["RELEASE_OK " + target, "RECEIPT_OK " + plan["releases"][target]["archive"], "SITE_OK " + pin]
        markers.extend(label + " " + target for label in ("SITE_CONFIG_OK", "SITE_RELOAD_OK", "SITE_RESTART_OK"))
        if plan["backup"]:
            markers.append(("SITE_BACKUP_VERIFIED " if rollback else "SITE_BACKUP_OK ") + plan["previous"])
        wrapper, split, body = native.start.partition(" <<'")
        require(split and wrapper.endswith("/bin/bash -s"), "Missing protected receiver boundary")
        body = body.split("\n", 1)[1]
        common = self.control["COMMON"]
        body += common["CPU_GUARD"] + "\n" if rollback else native.guard + native.lock
        body += '''work=$(mktemp -d "$base/.activate-XXXXXXXX")
trap 'python3 -IB -c "import shutil,sys;shutil.rmtree(sys.argv[1])" "$work"' EXIT
'''
        # Keep the complete ordered digest list even for the largest archive.
        # Only control scripts and pins travel on SSH. Leave room for the
        # exec argument limit without changing staging or the Blob protocol.
        payload = {}
        for name, digest in plan["programs"].items():
            data = (HERE / name).read_bytes()
            require(sha(data) == digest, "Receiver changed after review")
            payload[name] = data.decode("utf-8")
        request = dict(plan=plan, proof=self.proof, parts=[sha(part) for part in native.parts])
        payload["request.json"] = canonical(request).decode("ascii")
        body += self.control["encode"]('"$work/control.gz"', gzip.compress(canonical(payload), mtime=0))
        body += '''python3 -IB - "$work" <<'SITE_CONTROL'
import gzip, json, re, sys
from pathlib import Path
work = Path(sys.argv[1])
with gzip.open(work / "control.gz", "rb") as source:
    bundle = json.load(source)
for name, data in bundle.items():
    if name != "request.json" and not re.fullmatch("[a-z-]+[.]py", name):
        raise ValueError("Unexpected receiver file")
    with (work / name).open("xb") as output:
        output.write(data.encode("utf-8"))
SITE_CONTROL
'''
        body += (f'python3 -IB "$work/site-guest.py" {native.service} {native.receivers()[-1]} '
                 f'{action} {self.proof_hash} {nonce}\n')
        if not rollback and not self.application_review:
            # Other native receivers consume the exact stage only on success.
            parts = " ".join(f"{k:04}" for k in range(len(native.parts)))
            body += f'rm -- {parts}\ncd "$base"\nrmdir -- "$stage"\n'
        command = common["ssh_command"]('test "$(hostname -s)" = ' + common["VM"]
                                        + " && exec sudo -n /bin/bash -c " + shlex.quote(wrapper))
        script = "exec /bin/bash -c " + shlex.quote(body) + "\n"
        require(len(script.encode("ascii")) < 120000, "Site receiver exceeds command limit")
        return command, script, markers, pin

    def switch(self, journal, approve, *, rollback=False):
        def authorize():
            if self.application_review and not rollback:
                self.control["XMU"]["wait_for_campus"](self.site_plan["previous"])
            approve()
        self.control["XMU"]["locked_switch"](self.native, journal, authorize, *self.prepare(rollback=rollback),
                                             binding=self.proof_hash, action="rollback" if rollback else "activate")

    def check_activation(self, origin, spec, read):
        """Check the original reservation and actual send before considering withdrawal."""
        rows = read(origin / "release.jsonl")
        states = [row["state"] for row in rows]
        if states and states[-1] in ("active", "reconcile"):
            states.pop()
        require(len(states) == 5 and states[1] in ("cached", "resuming") and
                states == ["started", states[1], "staged", "prepare_requested", "switch_requested"]
                and rows[0].get("review") == self.proof and all(row.items() >= spec.items() for row in rows),
                "Reconcile the original site switch first")
        if states[1] == "cached":
            claim, = read(origin / "promotion.jsonl")
        else:
            claim = rows[3].get("reservation", {})
            require(re.fullmatch("[0-9a-f]{32}", rows[1].get("cacheId", ""))
                    and rows[1]["cacheId"] == claim.get("cacheId"), "Missing resumed site reservation")
        require(claim.items() >= dict(spec, state="reserved", review=self.proof).items(),
                "Original site reservation changed")
        calls = [row for row in read(origin / "native.jsonl") if row["operation"] != "status"]
        pinned = dict(service=self.native.service, revision=self.native.revision, expected=self.native.expected,
                      digest=self.digest, siteProof=self.proof_hash, target=self.control["VM"], transport="ssh")
        phases = [(row["operation"], row["state"]) for row in calls]
        require(all(row.items() >= pinned.items() for row in calls)
                and phases[:3] == [("prepare", "in_flight"), ("prepare", "confirmed"), ("activate", "in_flight")]
                and phases[3:] in ([], [("activate", "confirmed")], [("activate", "uncertain")]),
                "Missing or ambiguous original activation request")
