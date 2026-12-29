# Reviewed change to one Nginx site

Use this procedure for an explicitly authorized upgrade of **one existing owner** whose primary site changes. Resolve the requested routes against [production.json](../../nginx-routing/production.json). The declaration selects exactly that owner's primary hostname. A secondary hostname cannot select a second file. Check the [single-service procedure](../../.agents/skills/world-deploy-services/single.md) and all site-specific acceptance criteria first.

The default [deployment command](../scripts/deploy-blob.py) rejects undeclared changes on upgrades. Use the usual path for unchanged controls and the existing challenge-site procedure for first installs. Keep parallel publication, coordinated rollouts, infrastructure changes and broad installer commands out of this procedure. No step here grants publication, deployment, backup or rollback authority.

## Freeze the inputs

1. Confirm authority for the exact application, target file, scoped reload, owner and associated unit restarts, local backup and recovery. Select the published revision once. Review the complete binary diff, both trees, shared dependencies, tool revision, native installer and compatibility of both clients and servers across the switch. Never advance the application to obtain newer tools.
2. Follow the [SSH and Blob checks](azure-blob.md#verify-ssh-access), including pinned key-only SSH, region, worker qualification, health, CPU, space and an idle release lock. Record the full active commit, installed archive digest from `archive.sha256`, digest of **installed** `SHA256SUMS`, and the exact previous link's commit or `none`. Check the enabled site, unit files, renewal hook, certificates and proofs against the active receipt. Keep the active site exactly as installed. Do not edit it ahead of activation.
3. On the workstation keep the original checked archive, checksum, installed baseline's local `release` directory and successful package, native receiver and browser logs. Save the three logs beside the archive as `checks/package.log`, `checks/receiver.log` and `checks/browser.log`. Run the owner's complete build and replay with the shared archive and client limits. Published Siming keeps the [existing build and receipt](azure-blob.md#deploy-a-published-siming-application), including `.checks.json`. Keep all material private and outside both clean checkouts. Use the reviewed tool checkout for these commands.
4. Both Git versions must agree on ownership, enabled link, units and renewal hook. The archive's installer must include `--check-site` and match the reviewed tool and application bytes. An older installed script can remain unchanged. The receiver validates the old release against its **own** manifest and uses the incoming installer's read-only checks for both revisions. If the selected candidate lacks this entry, stop for an authorized, reviewed build. Never patch an archive.

The [planner](../scripts/site-review.py) restricts the existing configuration layout to the owned site. Listener, TLS, upstream and root changes, other virtual hosts, new file writers, includes, control file changes and changes to the previous-link layout require separate review outside this path. The scope check cannot establish routing correctness. Independently validate the candidate with a matching isolated Nginx and exercise the actual changed routes, request limits, privacy boundaries and fallback behavior before signing.

## Declare and review offline

Use Bash in the clean tool checkout. Set `SERVICE` and `HOST` from the reviewed inventory, `APP` to the clean application checkout, `ARCHIVE` to the verified tarball and `PREVIOUS_SERVICE` to the baseline replay. Set `REVISION`, `PREVIOUS` and `SIMING` to the existing full Git pins. Use `MODE=single` for a direct child of the installed revision or `MODE=main` for the reviewed cumulative diff. Other owners retain the exact GitHub main requirement. Set `OUT` to a fresh private directory.

```bash
set -euo pipefail
umask 077
target=(--service "$SERVICE" --revision "$REVISION" --previous "$PREVIOUS" --siming "$SIMING"
        --release-checkout "$APP" --archive "$ARCHIVE" --site-change "$HOST")
scope=("${target[@]}" --reviewed-main "$MODE" --baseline-service "$PREVIOUS_SERVICE"
       --installed-archive "$INSTALLED_ARCHIVE_SHA256" --installed-manifest "$INSTALLED_MANIFEST_SHA256"
       --installed-prior "$PRIOR")
PLAN="$OUT/site.json"
python3 -IB deployment/scripts/deploy-blob.py "${scope[@]}" --write-site-plan "$PLAN"
shasum -a 256 "$PLAN"
```

The declaration is not an approval. It binds both releases and manifests, control files, full patch, trees, tools, receiver scripts, native installer, prior link, backup requirement, test logs and archive. The archived delta's `REUSE` row is removed from its installed manifest by the native unpacker. An empty site delta or any other control delta fails.

Each independent reviewer verifies these inputs, the full patch, the original test results and the requested scope. The reviewer places **one** decision for their role in their own original report, immediately after an optional Markdown title and any already required application decision. For published Siming keep the original `SIMING_REVIEW` line first, unchanged, in each report. The next line binds the additional site decision. Use literal single spaces, full IDs and lowercase SHA-256 values.

```text
SITE_REVIEW quality PASS <service> <hostname> <previous> <revision> <full-patch-sha256> <site-json-sha256>
SITE_REVIEW producer PASS <service> <hostname> <previous> <revision> <full-patch-sha256> <site-json-sha256>
```

Check reviewer identity and supporting evidence independently. Never create a decision on a reviewer's behalf. Withdraw obsolete approvals from the originals. Use the exact same files for every check. Any change to the evidence requires reconciliation.

```bash
common=("${scope[@]}" --site-plan "$PLAN" --quality-record "$QUALITY" --producer-record "$PRODUCER")
python3 -IB deployment/scripts/deploy-blob.py "${common[@]}"
```

## Authorized activation

Only after every gate passes, use a fresh private log directory and run once.

```bash
python3 -IB deployment/scripts/deploy-blob.py "${common[@]}" --activate --logs "$OUT/activation"
```

The normal private Blob stream, committed-piece signals, verified timing and cache receipt, pinned import, shared resource limits, stage validation and exclusive promotion claim all apply. The [site receiver](../scripts/site-guest.py) verifies each private part and the archive, reuses the selected native unpacker and installs an inactive release under the host lock. Installed manifests, live controls, unit state, links, original decisions, public pins, history and load are checked around the final decision. A single direction-specific approval binds the entire declaration, both original file digests and a fresh nonce to the same SSH stream. A wrong, partial, duplicated, missing or late answer fails closed within the existing 90-second limit.

Until approval neither live links nor configuration nor services change. When the application uses `game.sqlite`, the receiver takes a host-local SQLite online backup including committed WAL pages, checks integrity and retains it in the root-only `.deploy/.site-<revision>/` directory. Never export that directory or replace the database or WAL. The only installed control replaced is the selected regular site file. The receiver checks `nginx -t`, requests graceful reload, verifies the master and accepting worker turnover, switches the authorized links and restarts the owner's declared units together. It never writes units, renewal hooks, certificates or other sites and never runs `daemon-reload`.

Require the bound `SITE_OK`, release and receipt markers, `SITE_CONFIG_OK`, `SITE_RELOAD_OK`, `SITE_RESTART_OK` and the backup marker when applicable. Check backend health, two complete consecutive Nginx rounds and the public version. Complete [public verification](../../.agents/skills/world-deploy-services/single.md#verify-or-recover), including neighboring sites, both client generations, isolated save compatibility, all dependent campuses and delayed CPU samples where applicable. For a receiver that retains its stage, use the same `common` arguments with `--clean --logs "$OUT/cleanup"` only after acceptance.

For an owner with a previous-client link, keep an old tab open across the upgrade. Verify that a missing, eligible asset resolves from the outgoing release with its exact manifest digest. Verify an unknown asset returns 404. Check a new tab against the restored version in isolated rollback rehearsal. Retain the original previous directory as well as both reviewed releases. A retained directory alone does not establish that Nginx or an existing browser tab can use it.

## Reconcile or withdraw

An interrupted command never authorizes a retry. With the original target pins, even after a review is withdrawn, inspect the host through the same read-only route.

```bash
python3 -IB deployment/scripts/deploy-blob.py "${target[@]}" --status --logs "$OUT/status"
```

Compare `SITE_STATE` and its proof digest in the private `site-status.txt` to the original native journal, deployed site digest, both links and installed manifests, lock, stage, public versions and the private release and promotion journals. `receiving` or `prepared` may leave a verified but inactive release. `activating` or `rolling_back` requires inspection of the host and journals. Never reissue an uncertain decision. For an interrupted **import only**, follow [staged recovery](azure-blob.md#status-cleanup-and-recovery) with the same reviewed `common` arguments and original private journals. Any reservation or evidence mismatch blocks resumption.

A failed switch attempts to restore the original site, both link states, services and verified routing. Require `ROLLBACK_OK` and independently recheck the restored site. On `ROLLBACK_FAILED`, `recovery_failed` or an unexplained state, stop writes, retain all evidence and escalate.

For an explicitly authorized withdrawal of an **active** reviewed change, keep the original argument direction and pass its activation journal directory. This command has a separate exclusive reservation and fresh locked approval. It checks the recorded request, active pair, backup and both receipts, even if the outgoing API is down. It can return only to the original baseline. It uses the already installed releases without upload, preserves the databases, clears the withdrawn fallback and verifies the restored API and two site rounds.

```bash
python3 -IB deployment/scripts/deploy-blob.py "${common[@]}" \
  --rollback-site "$OUT/activation" --logs "$OUT/withdrawal"
```

Repeat the public and delayed checks. Keep both installed releases, the private backup and all journals. Do not invoke standalone installation or broad recovery scripts across a reviewed site change.

## Offline regression

Run `python3 -IB deployment/scripts/tests/site-release.test.py` on the Unix workstation, together with the affected native activation, receiver, Blob, history and coordinator suites. The site tests use private Git fixtures, actual native archive validation, a locked disposable filesystem, SQLite and local pipes. Host commands and cloud services are simulated. They do not prove live Nginx semantics or grant deployment permission.
