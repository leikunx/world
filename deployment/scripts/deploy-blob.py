"""Deliver one approved World release via SSH and Blob, using the native locked receiver."""
import argparse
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


def resume_stage(path, spec, checkout):
    """Recover an interrupted import only before a switch was ever requested."""
    require(path.name == "cache.jsonl" and
            all(not path.resolve().is_relative_to(tree) for tree in (TX["ROOT"], checkout)),
            "Supply the interrupted release's private cache journal")
    require(not os.path.lexists(path.with_name("promotion.jsonl")),
            "A promotion has already been claimed. Never replay an uncertain activation")
    rows = STAGE["private_rows"](path.with_name("release.jsonl"))
    states = [row["state"] for row in rows]
    if states and states[-1] == "reconcile":
        states.pop()
    require(states in (["started", "cached"], ["started", "cached", "staged"])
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


def publish(args, native, spec):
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
    cache = folder / "cache.jsonl"
    send = SimpleNamespace(**common, mode="cache", style="pipeline", streams=args.streams, journal=cache)
    stage = SimpleNamespace(**common, cache_journal=cache, journal=folder / "import.jsonl")
    journal.write("started", **spec)
    phase = "preflight"
    try:
        CONTROL["check_checkout"](checkout, CONTROL["RX"]["Target"](spec["service"]))
        CONTROL["healthy"](spec, checkout)
        recovery = args.resume_staged
        if recovery:
            phase = "resume"
            cache_id = resume_stage(recovery, spec, checkout)
            journal.write("resuming", cacheId=cache_id, **spec)
        else:
            check_state(native, spec, controls, "before")
            phase = "transfer"
            with TX["transfer_slot"]():
                TX["run"](send, False, (args.revision, args.previous, args.siming, args.archive), planned=spec)
            journal.write("cached", **spec)
            phase = "import"
            require(STAGE["import_cached"](stage, planned=spec) == spec, "Imported archive differs from plan")
        check_state(native, spec, controls, "staged")
        journal.write("staged", **spec)
        phase = "activation"
        CONTROL["check_checkout"](checkout, CONTROL["RX"]["Target"](spec["service"]))
        CONTROL["healthy"](spec, checkout)
        # The original process may still be finishing when recovery begins.
        # Both must create the same file exclusively before dispatching SSH.
        # Keep it even when a reply is lost. Only live inspection can resolve that.
        claim = TX["Journal"]((recovery or cache).with_name("promotion.jsonl"), checkout)
        claim.write("reserved", **spec)
        journal.write("switch_requested", **spec)
        siming = spec["service"] == CONTROL["SIMING"]
        if siming:
            XMU["dispatch"](native, controls, "activate", *native.activate())
        else:
            CONTROL["dispatch"](native, controls, "activate", native.activate(),
                                ["RELEASE_OK " + args.revision, "RECEIPT_OK " + spec["digest"]])
        phase = "postflight"
        check_state(native, spec, controls, "active")
        live = dict(spec, previous=args.revision, siming=args.revision if siming else args.siming)
        CONTROL["healthy"](live, checkout)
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
    CONTROL["healthy"](dict(spec, previous=args.revision, siming=args.revision), args.release_checkout)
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
    cli.add_argument("--streams", type=int, choices=range(1, 9), default=4)
    cli.add_argument("--logs", type=Path, help="New private external directory for live operations")
    cli.add_argument("--resume-staged", type=Path, metavar="CACHE_JOURNAL",
                     help="For --activate only, verify a handoff interrupted before promotion")
    action = cli.add_mutually_exclusive_group()
    action.add_argument("--activate", action="store_true", help="Transfer and activate one approved release")
    action.add_argument("--status", action="store_true", help="Inspect the private stage and links over SSH")
    action.add_argument("--clean", action="store_true", help="Clean only a verified active Siming stage")
    args = cli.parse_args()
    if args.resume_staged and not args.activate:
        cli.error("--resume-staged requires explicit --activate")
    if args.clean and args.service != CONTROL["SIMING"]:
        cli.error("--clean only applies to Siming")
    if (args.activate or args.status or args.clean) != bool(args.logs):
        cli.error("Pair one live operation with --logs, or omit both for an offline plan")
    args.release_checkout = args.release_checkout.resolve(strict=True)
    native, spec = plan(args)
    print("Local plan", spec["service"], spec["revision"], spec["size"], spec["digest"], flush=True)
    if args.activate:
        publish(args, native, spec)
    elif args.status or args.clean:
        inspect_stage(args, native, spec)
    else:
        print("Offline only. No upload, staging or activation.")


if __name__ == "__main__":
    os.umask(0o077)
    main()
