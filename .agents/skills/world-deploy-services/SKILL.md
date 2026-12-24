---
name: world-deploy-services
description: Select the authorized World deployment or rollback workflow for one or multiple services. Resolve site ownership and preserve the requested scope.
---

# Choose the World deployment workflow

Resolve the requested service names and hostnames against the [inventory](../../../nginx-routing/production.json). Count owners, including secondary domains with their owning service.

- For one owner, follow [`$deploy-world-service`](../deploy-world-service/SKILL.md). It owns packaging, SSH and Blob transfer, verification, activation and recovery.
- For two or more named owners or an explicit request for every service, follow [`$deploy-world-all-services`](../deploy-world-all-services/SKILL.md). It coordinates one revision, a shared build and serial checks.

Preserve the requested action. An unspecified scope never means every service. Use pinned SSH for World VM commands. Keep GitHub publication and production activation separately authorized.

## Evolution Contract

Keep results and proposals in private goal state. Change routing only after a later run establishes a measurable improvement or a stable safety or operational requirement. Record the trigger, change, evidence, scope and rollback condition in the task record and [evolution log](references/evolution-log.md). Validate the two routes and incoming links before relying on changes. This compatibility entry grants no additional authority.
