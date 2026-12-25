"""Provision or verify the dedicated, same-region World release store via Azure CLI."""
import argparse
import json
import os
import re
import runpy
import subprocess
from pathlib import Path

HERE = Path(__file__).resolve().parent
CONTROL = runpy.run_path(str(HERE / "world-ssh.py"))
OWNERS = runpy.run_path(str(HERE / "blob-owners.py"))
PROTOCOL = OWNERS["PROTOCOL"]
VM = CONTROL["VM"]
GROUP = "VM-WORLD-LEIKUNX_GROUP"
CONTAINER = PROTOCOL["CONTAINER"]
TAG = "world-release-store-v1"
UUID = re.compile(r"[0-9a-fA-F]{8}(?:-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}")
READER = "Storage Blob Data Reader"
PUBLISHER = "Storage Blob Data Contributor"


def require(ok, message):
    if not ok:
        raise ValueError(message)


def az(*args):
    # Never use the subscription default implicitly for a VM or storage mutation.
    sub = os.environ["AZURE_SUBSCRIPTION_ID"]
    require(UUID.fullmatch(sub) and os.environ.get("AZURE_RESOURCE_GROUP", "").lower() == GROUP.lower(),
            "Set the reviewed Azure subscription ID and World resource group")
    # Microsoft Graph uses the current CLI user, not a subscription selector.
    scope = [] if args[0] in ("ad", "account") else ["--subscription", sub]
    cmd = [*CONTROL["azure_cli"](), *args, *scope, "--only-show-errors", "-o", "json"]
    result = subprocess.run(cmd, stdout=subprocess.PIPE, timeout=240)
    require(result.returncode == 0, "Azure CLI failed: " + " ".join(args[:3]))
    return json.loads(result.stdout or b"null")


def selected():
    account = os.environ["WORLD_BLOB_ACCOUNT"]
    require(re.fullmatch(r"[a-z0-9]{3,24}", account), "Invalid storage account name")
    profile = az("account", "show", "--query", "{cloud:environmentName,state:state,id:id}")
    require(profile["id"] == os.environ["AZURE_SUBSCRIPTION_ID"] and
            profile["cloud"] == "AzureCloud" and profile["state"] == "Enabled", "Wrong Azure context")
    return account


def machine():
    vm = az("vm", "show", "-g", GROUP, "-n", VM, "--query",
            "{region:location,identity:identity.principalId,kind:identity.type,state:provisioningState}")
    require(vm and re.fullmatch("[a-z0-9]+", vm["region"]), "Missing World VM region")
    return vm


def check_account(store, account, region):
    require(store.get("name") == account and store["location"] == region and
            store.get("tags", {}).get("worldPurpose") == TAG and
            store["sku"]["name"] == "Standard_LRS" and store["kind"] == "StorageV2" and
            store["provisioningState"] == "Succeeded", "Wrong store, region or provisioning state")
    require(store.get("allowBlobPublicAccess") is False and
            store.get("allowSharedKeyAccess") is False and store.get("enableHttpsTrafficOnly") is True and
            store.get("minimumTlsVersion") in ("TLS1_2", "TLS1_3") and
            store["primaryEndpoints"]["blob"] == f"https://{account}.blob.core.windows.net/",
            "Expected private, HTTPS-only, Entra-only Blob storage")
    return store["id"]


def storage(account, region, apply):
    resource = ["-g", GROUP, "-n", account]
    names = az("storage", "account", "list", "-g", GROUP, "--query", "[].name")
    if account not in names:
        require(apply, "Release storage account missing")
        require(az("storage", "account", "check-name", "-n", account)["nameAvailable"],
                "Choose a unique name for the World store")
        print("Creating a dedicated Standard_LRS store in", region, flush=True)
        az("storage", "account", "create", *resource, "--location", region,
           "--kind", "StorageV2", "--sku", "Standard_LRS", "--access-tier", "Hot",
           "--min-tls-version", "TLS1_2", "--https-only", "true", "--allow-blob-public-access", "false",
           "--allow-shared-key-access", "false", "--allow-cross-tenant-replication", "false",
           "--tags", "worldPurpose=" + TAG, "--query", "name")
    return check_account(az("storage", "account", "show", *resource), account, region)


def container(account, store, apply):
    resource = ["-g", GROUP, "--storage-account", account]
    names = az("storage", "container-rm", "list", *resource, "--query", "[].name")
    if CONTAINER not in names:
        require(apply, "Private release container missing")
        az("storage", "container-rm", "create", *resource, "-n", CONTAINER,
           "--fail-on-exist", "--public-access", "off")
    props = az("storage", "container-rm", "show", *resource, "-n", CONTAINER)
    scope = store + "/blobServices/default/containers/" + CONTAINER
    require(props["name"] == CONTAINER and props["id"].lower() == scope.lower() and
            props.get("publicAccess") in (None, "None", "off"), "Incorrect or public artifact container")
    return scope


def grant(principal, kind, role, scope, apply):
    require(UUID.fullmatch(principal), "Expected a principal object ID")
    def has_role():
        rows = az("role", "assignment", "list", "--assignee-object-id", principal, "--scope", scope,
                  "--role", role, "--fill-principal-name", "false", "--query", "[].scope")
        return any(r.lower() == scope.lower() for r in rows)
    if not has_role():
        require(apply, f"Missing scoped role: {role}")
        az("role", "assignment", "create", "--assignee-object-id", principal,
           "--assignee-principal-type", kind, "--role", role, "--scope", scope, "--query", "name")
        print("Assigned", role, "at", scope.split("/")[-1], flush=True)


def store_properties(account):
    return az("storage", "account", "show", "-g", GROUP, "-n", account)


def verify_store(account, region):
    return check_account(store_properties(account), account, region)


def setup(apply=False, wait=0):
    account = selected()
    vm = machine()
    operator = az("ad", "signed-in-user", "show", "--query", "id")
    require(UUID.fullmatch(operator), "Expected a signed-in publisher")
    store = storage(account, vm["region"], apply)
    scope = container(account, store, apply)
    grant(operator, "User", PUBLISHER, scope, apply)
    if not vm["identity"]:
        require(apply, "VM needs a system-assigned identity")
        with CONTROL["command_slot"](setup_wait=wait):
            current = machine()
            require(current["state"] == "Succeeded" and current["region"] == vm["region"] and
                    current["kind"] is None, "VM is busy or has other identities. Review before changing it")
            az("vm", "identity", "assign", "-g", GROUP, "-n", VM, "--identities", "[system]",
               "--query", "type")
        vm = machine()
    require(vm["identity"] and "SystemAssigned" in vm["kind"], "Check the VM system identity")
    grant(vm["identity"], "ServicePrincipal", READER, scope, apply)
    verify_store(account, vm["region"])
    return dict(vm=VM, account=account, region=vm["region"], container=CONTAINER,
                vmRole=READER, publisherRole=PUBLISHER, sharedKeys=False, anonymous=False,
                control="ssh")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__, allow_abbrev=False)
    parser.add_argument("--apply", action="store_true",
                        help="Create the private store, enable VM identity and grant the scoped roles")
    parser.add_argument("--wait", type=int, default=0, help="Seconds to wait for the setup slot")
    args = parser.parse_args()
    require(0 <= args.wait <= 900, "Wait must be between 0 and 900 seconds")
    print(json.dumps(setup(args.apply, args.wait)))
