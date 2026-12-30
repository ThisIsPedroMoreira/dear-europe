"""Check the frozen CSV-derived cohort against CORDIS's separate JSON archive."""
from collections import Counter
from decimal import Decimal
import gzip
import hashlib
import json
from pathlib import Path
import sys
import zipfile

import requests

ROOT = Path(__file__).resolve().parents[1]
SNAPSHOT = ROOT / "public" / "data"
URL = "https://cordis.europa.eu/data/cordis-HORIZONprojects-json.zip"


def check():
    cache = ROOT / ".cache" / "projects-json.zip"
    cache.parent.mkdir(exist_ok=True)
    if not cache.exists() or "--refresh" in sys.argv:
        with requests.get(URL, stream=True, timeout=180) as reply:
            reply.raise_for_status()
            with cache.open("wb") as target:
                for block in reply.iter_content(1024 * 512):
                    target.write(block)
    with gzip.open(SNAPSHOT / "projects.json.gz") as reader:
        projects = {p["id"]: p for p in json.load(reader)}
    countries = json.loads((SNAPSHOT / "catalog.json").read_bytes())["countries"]
    errors = Counter()
    seen = set()
    amount = 0
    total = 0
    with cache.open("rb") as file:
        print("JSON archive SHA-256", hashlib.file_digest(file, "sha256").hexdigest())
    with zipfile.ZipFile(cache) as archive:
        for name in archive.namelist():
            if not (name.startswith("project-rcn-") and name.endswith(".json")):
                continue
            p = json.loads(archive.read(name))
            total += 1
            orgs = [o for o in p["relations"]["associations"] if o.get("attributes", {}).get("type") == "coordinator"]
            if len(orgs) != 1:
                errors["coordinator_count"] += 1
                continue
            cc = orgs[0]["address"]["country"]
            if cc == "EL":
                cc = "GR"
            if cc not in countries:
                continue
            code = p["id"]
            if code in seen:
                errors["duplicate"] += 1
            seen.add(code)
            amount += Decimal(str(p["ecMaxContribution"])) * 100
            row = projects.get(code)
            if not row:
                errors["missing_from_csv"] += 1
                continue
            values = {
                "country": cc, "status": p["status"],
                "cost": Decimal(str(p["totalCost"])) * 100,
                "amount": Decimal(str(p["ecMaxContribution"])) * 100,
                "name": " ".join(p["acronym"].split()),
                "title": " ".join(p["title"].split()),
                "orgId": str(orgs[0]["id"]),
            }
            if "org" in row:
                values["org"] = " ".join(orgs[0]["legalName"].split())
            for field, value in values.items():
                if row[field] != value:
                    errors[field] += 1
    if missing := projects.keys() - seen:
        errors["missing_from_json"] = len(missing)
    print(total, "JSON projects.", len(seen), "in scope.", amount, "cents.")
    if errors:
        print("Disagreements by field", dict(errors))
        return 1
    print("All selected fields agree.")
    return 0


if __name__ == "__main__":
    sys.exit(check())
