# Deployment and rollback

- Run `bun run build:dev` from the root before publication.
- The Azure host receives verified artifacts and runs Nginx plus the Bun API. Never build, install project dependencies or check out source there.
- Maintain the inventory in `nginx-routing/production.json`, matching Nginx sites and systemd units, and the root README together. Keep release scripts in `deployment/scripts/` and host guidance in `deployment/docs/`.
- Use [`$world-deploy-services`](../skills/world-deploy-services/SKILL.md) and the [runbook](../../nginx-routing/README.md) for release and rollback.
- Keep CPU-intensive work on the workstation. Limit Azure VM work to receiving verified artifacts, activation and health checks.
- Use direct, key-only SSH to `vm-world-leikunx` for VM operations. Verify the pinned host key. The approved SSH rule allows all IPv4 sources. Leave network rules unchanged during releases.
- Use Azure CLI for cloud resources, identity, Blob access and metrics. Deliver verified artifacts through [same-region Azure Blob Storage](../../deployment/docs/azure-blob.md). Signal each committed piece on the same SSH connection and require a verified receipt before staging.
- Preserve the release lock and verify activation authorization. A single request can cover publication and activation. Fail closed on interruption.
