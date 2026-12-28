# Rotate the Siming player invitation

The public read-only `/api/player-group` endpoint reads one optional file in the game's state directory. It never accepts uploads. The file contains a 13-digit expiry in Unix milliseconds, a newline and a square 1-bit grayscale PNG. The API returns 204 when absent or expired. No restart, application switch, client cache purge or save migration is needed.

## Prepare on the workstation

Use an authorized invitation to the group named in the game. Crop out all names and member photos, retain a white margin of at least four QR modules, and export a 256–1536 px PNG without metadata. Keep it under 65,523 bytes. Decode the original and crop offline and compare the results without visiting the link. Keep all images, invite links and private journals outside Git.

Use the [existing regional Blob and pinned SSH setup](azure-blob.md). Verify the active revision, health, receipt, idle lock, worker qualification and CPU conditions. Use a clean checkout at the current main revision. Read the previous file SHA-256 from the last confirmed invitation journal and verify it over pinned SSH. Use `none` only if the fixed file is absent. An expired file still has a digest.

```bash
args=(--revision "$LIVE_SIMING" --expected "$OLD_FILE_SHA_OR_NONE" --png "$PRIVATE_PNG" --expires "$ISO_TIME_WITH_OFFSET")
python3 -I -B deployment/scripts/tests/player-group.test.py
python3 -I -B deployment/scripts/player-group.py "${args[@]}"
```

Review the expiry in the issuing time zone. Supply an ISO 8601 timestamp with an explicit offset, no later than seven days from now. The local plan prints the SHA-256 of the complete file. Only for an approved publication, with the same reviewed arguments and a fresh log directory outside the checkout, run

```bash
python3 -I -B deployment/scripts/player-group.py "${args[@]}" --activate --logs "$NEW_LOG_DIR"
```

The command sends the file through the private cache, checks its receipt and then replaces only `/var/lib/world-xmu/player-group.bin` under the deployment lock. The receiver checks the live revision and previous file digest before replacement. It never executes cached bytes. The delivery revision identifies the reviewed workstation tools. The destination remains pinned to the active Siming release.

## Verify and recover

Require `GROUP_OK`, the installed digest and a confirmed journal. Check the public response's image digest, expiry, no-store header and in-game rendering. Recheck the active links, health and delayed CPU. Never submit a live issue for testing.

After interruption, inspect the private journals, active release, lock and fixed file digest over pinned SSH, then compare the public response. Do not repeat an uncertain write. For a confirmed replacement, returning to a known, unexpired code uses the same process with the current file hash as the expected value. If no suitable replacement exists, the API hides the invitation at the configured expiry.
