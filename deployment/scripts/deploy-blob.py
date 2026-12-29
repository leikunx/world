"""Deliver one approved World release via SSH and Blob, using the native locked receiver."""
import argparse
from concurrent.futures import ThreadPoolExecutor
import io
import tarfile
import time
from threading import Event
from pathlib import Path
import os
import runpy
import subprocess
from types import SimpleNamespace

HERE = Path(__file__).resolve().parent
STAGE = runpy.run_path(str(HERE / "stage-blob.py"))
TX = STAGE["SEND"]
CONTROL, P, require = TX["CONTROL"], TX["P"], TX["require"]
XMU = CONTROL["XMU"]


def check_preparation(args, data, native):
    """Pin a compatible installer. Changed units, site or hooks use the normal path."""
    if getattr(args, "push_main_from", None) is not None:
        CONTROL["check_parent"](args.release_checkout, args.service, args.revision, args.push_main_from)
    controls = ["nginx-routing/nginx/sites-available/world-xmu.leikunx.com",
                "nginx-routing/systemd/world-xmu.service", "nginx-routing/systemd/world-xmu-social.service",
                "deployment/scripts/reload-certificate.sh"]
    require(not CONTROL["local"]("git", "-C", str(args.release_checkout), "--no-replace-objects",
                                 "diff", "--name-only", args.previous, args.revision, "--", *controls),
            "A prepared application release cannot change host controls")
    with tarfile.open(fileobj=io.BytesIO(data), mode="r:gz") as archive:
        for path in [*controls, "deployment/scripts/activate-release.sh"]:
            name = "deploy/" + Path(path).name
            member = archive.getmember(name)
            require(member.isfile() and 0 < member.size <= 1024 * 1024 and
                    archive.extractfile(member).read() == (args.release_checkout / path).read_bytes(),
                    "Mismatched deployment file " + path)
    require((args.release_checkout / "deployment/scripts/activate-release.sh").read_bytes() ==
            (HERE / "activate-release.sh").read_bytes(), "Different gated installer")
    _, request, _ = native.prepare()
    subprocess.run(["bash", "-n"], input=request.encode("ascii"), check=True)


def plan(args):
    """Prepare the native request locally. A dry run makes no network request."""
    service = args.service
    direct = service == CONTROL["SIMING"]
    CONTROL["validate_pins"](service, args.revision, args.previous, args.siming)
    target = CONTROL["RX"]["Target"](service)
    site = CONTROL["reviewed_site"](target, args.release_checkout)
    require(CONTROL["reviewed_site"](target) == site, "Different service layouts")
    site = CONTROL["staging_site"](target, args.release_checkout, args.previous, site)
    data = CONTROL["reviewed_archive"](args.archive, service, args.revision, args.previous, args.siming)
    spec = dict(action="stage", service=service, revision=args.revision, previous=args.previous,
                siming=args.siming, size=len(data), site=site, digest=P["sha"](data))
    native = (XMU["Release"](args.archive, args.revision, args.previous) if direct else
              CONTROL["Delivery"](args.archive, args.revision, args.previous, args.siming, service))
    require(native.sha == spec["digest"], "Archive changed during preparation")
    if getattr(args, "reviewed_main", None):
        require(direct and args.push_main_from is None, "Expected a published Siming release")
        CONTROL["check_checkout"](args.release_checkout, target)
        review = runpy.run_path(str(HERE / "siming-review.py"))
        args.review = review["Review"](args, TX["ROOT"], spec["digest"])
    if getattr(args, "push_main_from", None) is not None or getattr(args, "review", None):
        check_preparation(args, data, native)
    body, _ = STAGE["stage_command"](data, spec)
    activate = native.activate()
    for script in (body, native.status(), activate[0] if direct else activate):
        subprocess.run(["bash", "-n"], input=script.encode("ascii"), check=True)
    return native, spec


def check_state(native, spec, journal, phase):
    """Reject a stale base, prior candidate, partial import or missing final receipt."""
    require(phase in ("before", "staged", "active"), "Unknown release phase")
    siming = spec["service"] == CONTROL["SIMING"]
    active = phase == "active"
    base = "/srv/world/releases/" + spec["service"] + "/"
    current = base + (spec["revision"] if active else spec["previous"])
    if not active and spec["previous"] == "none":
        current = "none"
    if siming:
        status = XMU["dispatch"](native, journal, "status", native.status(), [])
        require(status["CURRENT"] == current and status["LOCK"] in ("idle", "absent") and
                status["RECEIPT"] == (spec["digest"] if active else "none") and
                status["PARTS"] == ("0" if phase == "before" else "1") * len(native.parts)
                and (not active or status["PREVIOUS"] == base + spec["previous"]),
                "Reconcile Siming links, receipt, lock and staged parts")
    else:
        reply = CONTROL["dispatch"](native, journal, "status", native.status(), [])
        lines = reply.splitlines()
        require(len(lines) >= 3 and lines[1] in ("LOCK idle", "LOCK absent"),
                "Release lock is busy or unknown")
        expected = ["CURRENT " + current, lines[1]]
        if spec["service"] in CONTROL["CHECK_PREVIOUS"]:
            # Existing tabs may fetch missing chunks from the outgoing release.
            prior = "none" if spec["previous"] == "none" else base + spec["previous"]
            if active or spec["previous"] == "none":
                expected.append("PREVIOUS " + prior)
            else:
                require(lines[2] == "PREVIOUS none" or
                        (lines[2].startswith("PREVIOUS " + base) and
                         CONTROL["HEX"].fullmatch(lines[2].removeprefix("PREVIOUS " + base))),
                        "Invalid previous release link")
                expected.append(lines[2])
        if active:
            expected.append("RECEIPT " + spec["digest"])
        expected.append("STATUS_OK" if phase == "staged" else "STAGE_ABSENT")
        require(lines == expected, "Reconcile release links, receipt and stage")


def resume_stage(path, spec, checkout, review=None):
    """Recover an interrupted import only before a switch was ever requested."""
    require(path.name == "cache.jsonl" and
            all(not path.resolve().is_relative_to(tree) for tree in (TX["ROOT"], checkout)),
            "Supply the interrupted release's private cache journal")
    require(not os.path.lexists(path.with_name("promotion.jsonl")),
            "A promotion has already been claimed. Never replay an uncertain activation")
    rows = STAGE["private_rows"](path.with_name("release.jsonl"))
    require(rows and rows[0].get("review") == (review.proof if review else None),
            "Original release evidence differs from this attempt")
    states = [row["state"] for row in rows]
    if states and states[-1] == "reconcile":
        states.pop()
    require(states in (["started", "cached"], ["started", "cached", "staged"],
                       ["started", "cached", "tests_passed"], ["started", "cached", "tests_passed", "staged"])
            and all(row.items() >= spec.items() for row in rows),
            "Reconcile prior release. Never replay an uncertain activation")
    account, region = TX["environment"]()
    cache_id = STAGE["checked_receipt"](path, spec, account, region)
    imports = STAGE["private_rows"](path.with_name("import.jsonl"))
    require([row["state"] for row in imports] in (
                ["in_flight"], ["in_flight", "uncertain"], ["in_flight", "confirmed"])
            and all(row.items() >= dict(spec, cacheId=cache_id).items() for row in imports),
            "The import journal does not identify this verified cache receipt")
    TX["verify_worker"](account)
    return cache_id


def publish_main(args, spec, journal):
    """Called only after a complete checked install has paused before the link switch."""
    checkout = args.release_checkout
    journal.write("ready_for_main", parent=args.push_main_from, **spec)
    CONTROL["healthy"](spec, checkout, push_from=args.push_main_from)
    journal.write("push_requested", parent=args.push_main_from, **spec)
    started = time.monotonic()
    subprocess.run(["git", "push", "--no-follow-tags", "--recurse-submodules=no", CONTROL["GITHUB"],
                    spec["revision"] + ":refs/heads/main"], cwd=checkout, check=True, timeout=35,
                   stdin=subprocess.DEVNULL)
    pushed = time.monotonic()
    journal.write("push_ok", pushSeconds=round(pushed - started, 6), **spec)
    # Normal checks now require the new SHA on GitHub and the old live SHA.
    CONTROL["healthy"](spec, checkout)
    journal.write("switch_requested", afterPushSeconds=round(time.monotonic() - pushed, 6), **spec)
    return pushed


def observe_public(spec, pushed, done):
    """Read-only timing sample. The receiver and postflight remain authoritative."""
    while not done.wait(0.5):
        try:
            observed = CONTROL["live"](spec["service"])
        except (OSError, ValueError, KeyError, subprocess.SubprocessError):
            continue  # A transient response does not identify the new version.
        if observed == spec["revision"]:
            return round(time.monotonic() - pushed, 6)
        if observed != spec["previous"]:
            return None


def prepare_and_publish(args, native, spec, journal, controls):
    done = Event()
    with ThreadPoolExecutor(max_workers=1) as pool:
        samples = []

        def authorize():
            pushed = publish_main(args, spec, journal)
            samples.append((pushed, pool.submit(observe_public, spec, pushed, done)))

        try:
            XMU["prepared_switch"](native, controls, authorize)
            confirmed = time.monotonic()
        finally:
            done.set()
        pushed, observation = samples[0]
        journal.write("host_confirmed", publicSeconds=observation.result(),
                      hostSeconds=round(confirmed - pushed, 6), **spec)


def publish(args, native, spec, *, gate=None):
    """All mutation is explicit. Never retry a promotion after losing a response."""
    checkout = args.release_checkout
    folder = args.logs.resolve()
    require(not any(folder.is_relative_to(tree) for tree in (TX["ROOT"], checkout)),
            "Keep operation logs outside the checkout")
    folder.mkdir(mode=0o700, exist_ok=False)
    journal = TX["Journal"](folder / "release.jsonl", checkout)
    controls = folder / "native.jsonl"
    common = dict(service=spec["service"], revision=spec["revision"], previous=spec["previous"],
                  siming=spec["siming"], archive=args.archive, release_checkout=checkout)
    parent = getattr(args, "push_main_from", None)
    review = getattr(args, "review", None)
    options = {}
    if review is not None:
        require(args.activate and parent is None and gate is None and args.service == CONTROL["SIMING"],
                "Expected a reviewed Siming activation")
        options["review"] = common["review"] = review
    if parent is not None:
        require(gate is not None and args.activate and not args.resume_staged and args.service == CONTROL["SIMING"],
                "Prepare and push only a new, explicitly authorized Siming release")
        common["push_from"] = parent

    def preflight():
        CONTROL["check_checkout"](checkout, CONTROL["RX"]["Target"](spec["service"]))
        if parent is None:
            CONTROL["healthy"](spec, checkout, **options)
        else:
            CONTROL["healthy"](spec, checkout, push_from=parent)

    cache = folder / "cache.jsonl"
    send = SimpleNamespace(**common, mode="cache", style="pipeline", streams=args.streams, journal=cache)
    stage = SimpleNamespace(**common, cache_journal=cache, journal=folder / "import.jsonl")
    journal.write("started", **spec, **({"review": review.proof} if review else {}))
    phase = "preflight"
    try:
        # For a new combined release the sender checks checkout, public pins,
        # status and CPU just before transfer. Avoid repeating those calls.
        if parent is None:
            preflight()
        recovery = args.resume_staged
        if recovery:
            phase = "resume"
            cache_id = resume_stage(recovery, spec, checkout, review)
            journal.write("resuming", cacheId=cache_id, **spec)
        else:
            check_state(native, spec, controls, "before")
            if gate is not None:
                gate(wait=False)
                send.local_gate = gate
            phase = "transfer"
            with TX["transfer_slot"]():
                TX["run"](send, False, (args.revision, args.previous, args.siming, args.archive), planned=spec)
            journal.write("cached", **spec)
            if gate is not None:
                phase = "local_tests"
                gate(wait=True)
                stage.archive = args.archive
                journal.write("tests_passed", **spec)
            phase = "import"
            require(STAGE["import_cached"](stage, planned=spec) == spec, "Imported archive differs from plan")
        check_state(native, spec, controls, "staged")
        journal.write("staged", **spec)
        phase = "activation"
        preflight()
        # The original process may still be finishing when recovery begins.
        # Both must create the same file exclusively before dispatching SSH.
        # Keep it even when a reply is lost. Only live inspection can resolve that.
        claim = TX["Journal"]((recovery or cache).with_name("promotion.jsonl"), checkout)
        claim.write("reserved", **spec)
        siming = spec["service"] == CONTROL["SIMING"]
        if parent is not None:
            journal.write("prepare_requested", parent=parent, **spec)
            prepare_and_publish(args, native, spec, journal, controls)
        elif review is not None:
            # The installer holds the release lock and has not changed a link.
            # Check the published commit again, without pushing or changing HEAD.
            def approve_reviewed():
                preflight()
                journal.write("switch_requested", main=review.last_main, **spec)

            journal.write("prepare_requested", main=review.last_main, **spec)
            XMU["prepared_switch"](native, controls, approve_reviewed)
        else:
            journal.write("switch_requested", **spec)
            if siming:
                XMU["dispatch"](native, controls, "activate", *native.activate())
            else:
                CONTROL["dispatch"](native, controls, "activate", native.activate(),
                                    ["RELEASE_OK " + args.revision, "RECEIPT_OK " + spec["digest"]])
        phase = "postflight"
        check_state(native, spec, controls, "active")
        live = dict(spec, previous=args.revision, siming=args.revision if siming else args.siming)
        CONTROL["healthy"](live, checkout, **options)
        journal.write("active", **spec)
    except BaseException:
        journal.write("reconcile", phase=phase, **spec)
        raise


def inspect_stage(args, native, spec):
    """Reconcile an interrupted release. Status never replays activation."""
    folder = args.logs.resolve()
    require(not any(folder.is_relative_to(tree) for tree in (TX["ROOT"], args.release_checkout)),
            "Keep operation logs outside the checkout")
    folder.mkdir(mode=0o700, exist_ok=False)
    journal = folder / "native.jsonl"
    if args.service != CONTROL["SIMING"]:
        CONTROL["dispatch"](native, journal, "status", native.status(), [])
        return
    if not args.clean:
        XMU["dispatch"](native, journal, "status", native.status(), [])
        return
    # Cleanup is a separate command, only valid after the public switch.
    check_state(native, spec, journal, "active")
    CONTROL["check_checkout"](args.release_checkout, CONTROL["RX"]["Target"](args.service))
    CONTROL["healthy"](dict(spec, previous=args.revision, siming=args.revision), args.release_checkout,
                       review=getattr(args, "review", None))
    XMU["dispatch"](native, journal, "clean", *native.clean())
    result = XMU["dispatch"](native, journal, "status", native.status(), [])
    require(result["PARTS"] == "0" * len(native.parts) and result["RECEIPT"] == native.sha
            and result["CURRENT"] == XMU["BASE"] + "/" + args.revision
            and result["PREVIOUS"] == XMU["BASE"] + "/" + args.previous, "Check Siming cleanup")


def main():
    cli = argparse.ArgumentParser(description=__doc__, allow_abbrev=False)
    cli.add_argument("--service", required=True, choices=CONTROL["APPROVED"])
    for name in ("revision", "previous", "siming"):
        cli.add_argument("--" + name, required=True)
    cli.add_argument("--archive", type=Path, required=True)
    cli.add_argument("--release-checkout", type=Path, default=TX["ROOT"])
    cli.add_argument("--reviewed-main", choices=("main", "single"),
                     help="Published Siming application. Keep the selected revision fixed")
    cli.add_argument("--quality-record", type=Path)
    cli.add_argument("--producer-record", type=Path)
    cli.add_argument("--streams", type=int, choices=range(1, 9), default=4)
    cli.add_argument("--logs", type=Path, help="New private external directory for live operations")
    cli.add_argument("--resume-staged", type=Path, metavar="CACHE_JOURNAL",
                     help="For --activate only, verify a handoff interrupted before promotion")
    cli.add_argument("--push-main-from", metavar="PARENT",
                     help="Siming only. With --activate prepare first, then push one commit and switch")
    cli.add_argument("--build-from", type=Path, metavar="PREVIOUS_SERVICE",
                     help="Build once and overlap the local Siming tests with VM cache delivery")
    action = cli.add_mutually_exclusive_group()
    action.add_argument("--activate", action="store_true", help="Transfer and activate one approved release")
    action.add_argument("--status", action="store_true", help="Inspect the private stage and links over SSH")
    action.add_argument("--clean", action="store_true", help="Clean only a verified active Siming stage")
    args = cli.parse_args()
    records = (args.reviewed_main, args.quality_record, args.producer_record)
    if any(records) and (not all(records) or args.service != CONTROL["SIMING"] or args.push_main_from):
        cli.error("Pair --reviewed-main with the quality and producer records for published Siming only")
    if args.activate and args.service == CONTROL["SIMING"] and args.push_main_from is None and not all(records):
        cli.error("A published Siming activation needs both independent review records")
    if args.push_main_from is not None and (args.service != CONTROL["SIMING"] or args.status
            or args.clean or args.resume_staged or not CONTROL["HEX"].fullmatch(args.push_main_from)):
        cli.error("--push-main-from requires one full parent ID and a new Siming plan or activation")
    if (args.build_from is not None) != (args.activate and args.push_main_from is not None):
        cli.error("Pair --build-from with --activate and --push-main-from")
    if args.resume_staged and not args.activate:
        cli.error("--resume-staged requires explicit --activate")
    if args.clean and args.service != CONTROL["SIMING"]:
        cli.error("--clean only applies to Siming")
    if (args.activate or args.status or args.clean) != bool(args.logs):
        cli.error("Pair one live operation with --logs, or omit both for an offline plan")
    args.release_checkout = args.release_checkout.resolve(strict=True)
    if args.build_from is not None:
        CONTROL["validate_pins"](args.service, args.revision, args.previous, args.siming)
        CONTROL["check_parent"](args.release_checkout, args.service, args.revision, args.push_main_from)
        CONTROL["check_checkout"](args.release_checkout, CONTROL["RX"]["Target"](args.service))
        require(not args.logs.exists() and not args.logs.resolve().is_relative_to(TX["ROOT"]) and
                not args.logs.resolve().is_relative_to(args.archive.parent.resolve()),
                "Use a new journal directory outside the package and checkout")
        build = runpy.run_path(str(HERE / "siming-build.py"))
        with build["candidate"](args) as gate:
            native, spec = plan(args)
            print("Local plan", spec["service"], spec["revision"], spec["size"], spec["digest"], flush=True)
            publish(args, native, spec, gate=gate)
        return
    native, spec = plan(args)
    print("Local plan", spec["service"], spec["revision"], spec["size"], spec["digest"], flush=True)
    if args.activate:
        publish(args, native, spec)
    elif args.status or args.clean:
        inspect_stage(args, native, spec)
    else:
        print("Offline only. No upload, staging, push or activation.")


if __name__ == "__main__":
    os.umask(0o077)
    main()
