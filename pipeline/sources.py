"""Build the public evidence extract. All network access is to defined EU sources."""
from __future__ import annotations

import csv
import gzip
import hashlib
import io
import json
import re
import sys
import zipfile
from collections import Counter, defaultdict
from datetime import datetime, timezone
from decimal import Decimal
from pathlib import Path
from urllib.parse import urlencode

import pymupdf
import requests

ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT / ".cache"
OUT = ROOT / "public" / "data"
COUNTRIES = {
    "AT":"Austria","BE":"Belgium","BG":"Bulgaria","HR":"Croatia","CY":"Cyprus",
    "CZ":"Czechia","DK":"Denmark","EE":"Estonia","FI":"Finland","FR":"France",
    "DE":"Germany","GR":"Greece","HU":"Hungary","IE":"Ireland","IT":"Italy",
    "LV":"Latvia","LT":"Lithuania","LU":"Luxembourg","MT":"Malta","NL":"Netherlands",
    "PL":"Poland","PT":"Portugal","RO":"Romania","SK":"Slovakia","SI":"Slovenia",
    "ES":"Spain","SE":"Sweden"
}
ISO = dict(zip("AUT BEL BGR HRV CYP CZE DNK EST FIN FRA DEU GRC HUN IRL ITA LVA LTU LUX MLT NLD POL PRT ROU SVK SVN ESP SWE".split(), COUNTRIES, strict=True))
CORDIS = "https://cordis.europa.eu/data/cordis-HORIZON"
URLS = {
    "projects": CORDIS + "projects-csv.zip",
    "deliverables": CORDIS + "projectDeliverables-csv.zip",
    "publications": CORDIS + "projectPublications-csv.zip",
    "ftsdata":"https://ec.europa.eu/budget/financial-transparency-system/download/2025_FTS_dataset_en.csv",
    "eca":"https://www.eca.europa.eu/ECAPublications/SR-2026-02/SR-2026-02_EN.pdf",
    "kohesio":"https://cohesiondata.ec.europa.eu/resource/557j-pmg8.json?" + urlencode({
        "$query":"select country,fund_code,count(*) as records,count(distinct operation_unique_identifier) as operations where country in ("+
        ",".join(f"'{c}'" for c in COUNTRIES.values())+") group by country,fund_code order by country,fund_code limit 500"}),
    "ted":"https://api.ted.europa.eu/v3/notices/search",
}
TED = {"query":"publication-date = 20261127 AND form-type = result",
       "fields":["publication-number","notice-title","buyer-country","form-type","publication-date","total-value","total-value-cur"],
       "limit":100, "page":1}
MANIFEST = {}

def digest(b):
    return hashlib.sha256(b).hexdigest()

def compact(obj):
    return json.dumps(obj, ensure_ascii=False, separators=(",", ":"), sort_keys=True).encode()

def fetch(key):
    path = CACHE / key
    if not path.exists() or "--refresh" in sys.argv:
        if key == "ted":
            r = requests.post(URLS[key], json=TED, timeout=100)
        else:
            r = requests.get(URLS[key], timeout=180)
        r.raise_for_status()
        path.write_bytes(r.content)
        if key in {"ftsdata", "deliverables", "kohesio"}:
            metadata = dict(sha256=digest(r.content), size=len(r.content),
                            lastModified=r.headers.get("last-modified"),
                            etag=r.headers.get("etag"))
            (CACHE / (key + ".meta.json")).write_bytes(compact(metadata))
    MANIFEST[key] = {"url":URLS[key], "sha256":digest(path.read_bytes()),
                     "retrieved":datetime.fromtimestamp(path.stat().st_mtime, timezone.utc).date().isoformat()}
    if key in {"ftsdata", "deliverables", "kohesio"}:
        sidecar = CACHE / (key + ".meta.json")
        if not sidecar.exists():
            raise ValueError("Missing source metadata. Run the initial extraction with --refresh")
        meta = json.loads(sidecar.read_bytes())
        assert meta["sha256"] == MANIFEST[key]["sha256"]
        MANIFEST[key]["validators"] = {k:v for k,v in meta.items() if k != "sha256"}
    if key == "ted":
        MANIFEST[key]["post"] = TED
    return path

def rows(archive, name):
    """CORDIS quotes every field and places each record on one physical line.

    Some long text cells contain a literal opening quote adjacent to the
    wrapper. A generic CSV reader can shift subsequent fields silently.
    Require the exact wrapper and a full row, or fail this entire import.
    """
    def split(line):
        line = line.rstrip("\r\n")
        if not (line.startswith('"') and line.endswith('"')):
            raise ValueError(f"{name} has a missing field wrapper")
        return line[1:-1].split('";"')
    with archive.open(name + ".csv") as raw:
        lines = io.TextIOWrapper(raw, encoding="utf-8-sig", newline="\n")
        columns = split(next(lines))
        if len(set(columns)) != len(columns):
            raise ValueError(f"Duplicate columns in {name}")
        for i,line in enumerate(lines, start=2):
            fields = split(line)
            if len(fields) != len(columns):
                raise ValueError(f"{name} line {i} has {len(fields)} fields, expected {len(columns)}")
            yield dict(zip(columns, fields, strict=True))

def cents(value):
    n = Decimal(value) * 100
    if not n.is_finite() or n != int(n) or abs(n) >= 2**53:
        raise ValueError(f"Incorrect monetary value {value}")
    return int(n)

def clean(value):
    return " ".join(value.split())

def projects():
    co = {}
    count = Counter()
    entities = {}
    with zipfile.ZipFile(fetch("projects")) as z:
        info = z.getinfo("project.csv")
        MANIFEST["projects"]["archiveDate"] = "%04d-%02d-%02d" % info.date_time[:3]
        for x in rows(z, "organization"):
            pid = x["projectID"]
            count[pid] += 1
            if x["role"] == "coordinator":
                assert pid not in co, "Ambiguous coordinator"
                cc = "GR" if x["country"] == "EL" else x["country"]
                co[pid] = (cc, x["organisationID"], clean(x["name"]), x["activityType"])
        result = {}
        for x in rows(z, "project"):
            pid = x["id"]
            cc, oid, organisation, kind = co[pid]
            if cc not in COUNTRIES:
                continue
            assert pid.isdigit() and pid not in result and x["frameworkProgramme"] == "HORIZON"
            fields = dict(id=pid, country=cc, name=clean(x["acronym"]), title=clean(x["title"]),
                          status=x["status"], start=x["startDate"], end=x["endDate"],
                          amount=cents(x["ecMaxContribution"].replace(",",".")),
                          cost=cents(x["totalCost"].replace(",",".")), participants=count[pid],
                          orgId=oid, docs=0, papers=0)
            if kind in {"HES","PUB","REC"}:
                fields["org"] = organisation
            result[pid] = fields
        MANIFEST["projects"]["coordinators"] = len(co)
    linked = defaultdict(set)
    for source,file,col in [("deliverables","projectDeliverables","docs"),("publications","projectPublications","papers")]:
        with zipfile.ZipFile(fetch(source)) as z:
            count_rows = 0
            for x in rows(z, file):
                count_rows += 1
                if not x["projectID"].isdigit():
                    raise ValueError(f"Missing project ID in {file}")
                p = result.get(x["projectID"])
                if not p:
                    continue
                p[col] += 1
                if col == "docs" and re.fullmatch(r"https://ec\.europa\.eu/research/participants/documents/downloadPublic\?documentIds=[0-9a-fA-F]+&appId=PPGMS",x["url"]):
                    doc = x["url"].split("=")[1].split("&")[0]
                    linked[x["projectID"]].add(doc)
                if col == "papers" and re.fullmatch(r"10\.\d{4,9}/[a-zA-Z0-9.()/;_:-]{1,140}",x["doi"]):
                    p["doi"] = min(p.get("doi",x["doi"]),x["doi"])
            MANIFEST[source]["rows"] = count_rows
    # Retain counts only. A link in the public index does not establish access rights.
    for pid,ids in linked.items():
        result[pid]["links"] = len(ids)
    assert set(p["country"] for p in result.values()) == set(COUNTRIES)
    return result

def commitments(result):
    # Repeated budget references usually represent several recipients. Never sum their totals.
    group = defaultdict(set)
    with fetch("ftsdata").open(encoding="utf-8-sig",newline="") as f:
        r=csv.reader(f)
        header=next(r)
        assert [header[i] for i in [5,20,27,33]] == ["Reference (Budget)","Commitment contracted amount (EUR) (A)","Project ID","Programme name"]
        for x in r:
            if x[27] in result and x[33]=="1.0.11 - Horizon Europe" and x[5] not in ("","-"):
                group[x[5]].add((x[27],x[20]))
    matches=0
    for ref, versions in sorted(group.items()):
        if len(versions)!=1:
            continue
        pid,amount=next(iter(versions))
        if not amount or not re.fullmatch(r"[a-zA-Z0-9._/-]{1,70}",ref):
            continue
        result[pid].setdefault("fts",[]).append([ref,cents(amount.replace(",",""))])
        matches+=1
    MANIFEST["ftsdata"]["matchedReferences"]=matches
    MANIFEST["ftsdata"]["matchedProjects"]=sum("fts" in p for p in result.values())
    assert matches>0

def audits():
    with pymupdf.open(stream=fetch("eca").read_bytes(),filetype="pdf") as doc:
        table = clean(doc[8].get_text())
    assert "Table 1" in table and "2019 values" in table
    names = ["Rail Baltica2","Lyon-Turin rail link","Brenner Base Tunnel","Fehmarn Belt fixed link3","Basque Y","Canal Seine Nord Europe","A1 motorway","E59 railway line4"]
    out=[]
    for i,name in enumerate(names):
        block=table.split(name+" ",1)[1].split(names[i+1] if i<7 else "Total ",1)[0].strip()
        match=re.fullmatch(r"(\d+ \d{3}) (\d+ \d{3}) (\d+ \d{3}) ([+-] \d+) % ([+-] \d+) %",block)
        assert match, block
        a,b,c,delta,original=[int(v.replace(" ","")) for v in match.groups()]
        assert round((c/b-1)*100)==delta
        out.append(dict(id=f"eca-{i+1}",name=name.rstrip("234"),initial=a,baseline=b,revised=c,change=delta,publishedVsInitial=original,recomputedVsInitial=round((c/a-1)*100)))
    return out

def procurement():
    notices=json.loads(fetch("ted").read_bytes(),parse_float=Decimal)["notices"]
    out=[]
    for n in notices:
        country=n.get("buyer-country") or []
        if len(country)!=1 or country[0] not in ISO or n.get("total-value-cur")!=["EUR"] or not n.get("total-value"):
            continue
        title=n.get("notice-title",{}).get("eng","").split(" – ")
        if len(title)<2: continue
        assert n["form-type"]=="result" and n["publication-date"].startswith("2026-11-27")
        out.append(dict(id=n["publication-number"],country=ISO[country[0]],category=title[1],amount=cents(n["total-value"])))
    assert out and len({n["id"] for n in out})==len(out)
    return sorted(out, key=lambda x:x["id"])

def cohesion():
    byname={v:k for k,v in COUNTRIES.items()}
    raw=json.loads(fetch("kohesio").read_bytes())
    assert 0<len(raw)<500
    return [dict(country=byname[x["country"]],fund=x["fund_code"],rows=int(x["records"]),operations=int(x["operations"])) for x in raw if x.get("fund_code")]

def main():
    CACHE.mkdir(exist_ok=True)
    OUT.mkdir(exist_ok=True,parents=True)
    records=projects()
    commitments(records)
    data=sorted(records.values(),key=lambda x:x["id"])
    other=dict(audits=audits(),procurement=procurement(),cohesion=cohesion())
    raw=compact(data)
    summary={}
    for cc in COUNTRIES:
        ps=[x for x in data if x["country"]==cc]
        summary[cc] = dict(projects=len(ps),amount=sum(x["amount"] for x in ps),closed=sum(x["status"]=="CLOSED" for x in ps),withOutputs=sum(bool(x["docs"]+x["papers"]) for x in ps),linked=sum("fts" in x for x in ps))
    revision=digest(raw+compact(other))[:12]
    meta=dict(revision=revision,countries=summary,sources=MANIFEST, **other)
    (OUT/"projects.json.gz").write_bytes(gzip.compress(raw,compresslevel=9,mtime=0))
    (OUT/"catalog.json").write_text(json.dumps(meta,indent=2,ensure_ascii=False)+"\n",encoding="utf-8",newline="\n")
    print(revision, len(data),"projects",MANIFEST["ftsdata"]["matchedProjects"],"with FTS references",len(other["procurement"]),"TED results",len(other["cohesion"]),"fund groups")

if __name__=="__main__":
    main()
