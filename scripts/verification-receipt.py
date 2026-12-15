#!/usr/bin/env python3
"""Advisory source receipts for local iterations. Never skips a gate."""
import argparse, hashlib, json, os, pathlib, re, subprocess, sys, tempfile, time
ROOT=pathlib.Path(__file__).resolve().parents[1]
PATHS={"frontend":("frontend","contracts","scripts","Makefile"),"backend":("backend","contracts","scripts","Makefile")}
EXCLUDE={".git",".cache",".mypy_cache",".ruff_cache",".pytest_cache",".venv","node_modules","dist","coverage","__pycache__","catalogo-static","test-results","playwright-report"}
SECRET=re.compile(r"(^|/)(\.env(?:\.|$)|secrets?(?:/|$)|credentials?(?:/|$))",re.I)
def git(root,*args):
    return subprocess.check_output(["git","-C",str(root),*args],timeout=10)
def snapshot(scope,root=ROOT):
    h=hashlib.sha256();revision=git(root,"rev-parse","HEAD").decode().strip();h.update(revision.encode())
    names=sorted(set(git(root,"ls-files","-z","--cached","--others","--exclude-standard","--",*PATHS[scope]).split(b"\0"))-{b""})
    count=0;excluded=0
    for raw in names:
        name=os.fsdecode(raw)
        if set(pathlib.PurePosixPath(name).parts)&EXCLUDE or SECRET.search(name) or pathlib.PurePosixPath(name).suffix.lower() in {".pem",".p12",".key"}:
            excluded+=1;continue
        p=root/name
        h.update(len(raw).to_bytes(8,"big"));h.update(raw)
        if not p.resolve().is_relative_to(root.resolve()):
            h.update(b"X");excluded+=1
        elif p.is_symlink():
            h.update(b"L"+os.fsencode(os.readlink(p)));excluded+=1
        elif p.is_file():
            h.update(b"F")
            with p.open("rb") as f:
                for chunk in iter(lambda:f.read(1024*1024),b""):h.update(chunk)
            count+=1
        else:h.update(b"M")
        h.update(b"\0")
    # Advisory only: installed transitive dependency bytes, ignored config, services
    # and all environment variables are deliberately not asserted equivalent.
    tool=hashlib.sha256()
    if scope=="frontend":
        for name in ("typescript","vitest","eslint","prettier","vite","@testing-library/jest-dom"):
            p=root/"frontend/node_modules"/name/"package.json"
            tool.update(name.encode());tool.update(p.read_bytes() if p.is_file() else b"missing")
    else:
        p=root/"backend/.venv/bin/python"
        if p.exists():
            out=subprocess.check_output([str(p),"-I","-c","import sys,importlib.metadata as m;print(sys.version);print(sorted((d.metadata['Name'],d.version) for d in m.distributions() if d.metadata.get('Name')))"],timeout=10)
            tool.update(out)
    return {"revision":revision,"source":h.hexdigest(),"tool_manifest":tool.hexdigest(),"files":count,"excluded":excluded}
def status(scope):
    now=snapshot(scope)
    base=ROOT/("frontend/.cache/agent-checks/iteration" if scope=="frontend" else "backend/.mypy_cache/agent-receipts")
    rows=[]
    for p in sorted(base.glob("run-*/receipt.json"),key=lambda p:p.stat().st_mtime,reverse=True)[:12]:
        try:
            d=json.loads(p.read_text());before=d.get("source_before");after=d.get("source_after")
            match=bool(d.get("exit_code")==0 and before and before==after==now)
            rows.append({"receipt":str(p),"same_source_and_tool_manifest":match,"exit_code":d.get("exit_code"),"scope":d.get("scope"),"files":d.get("files"),"tests":d.get("tests"),"total_ms":d.get("total_ms")})
        except (OSError,ValueError):continue
    return {"current":now,"receipts":rows,"advisory_only":True,"full_gate_pending":True,"limits":"Not proof of ignored config, dependency bytes, environment or external services. No automatic reuse."}
def mypy_iter():
    backend=ROOT/"backend";python=backend/".venv/bin/python"
    if not python.is_file():raise RuntimeError("Falta backend/.venv/bin/python")
    base=backend/".mypy_cache/agent-receipts";base.mkdir(parents=True,exist_ok=True,mode=0o700)
    run=pathlib.Path(tempfile.mkdtemp(prefix="run-",dir=base))
    before=snapshot("backend");t=time.monotonic();log=run/"mypy.log"
    with log.open("wb") as f:
        z=subprocess.run([str(python),"-m","mypy","--incremental","--cache-dir",".mypy_cache/agent-iter","app"],cwd=backend,stdout=f,stderr=subprocess.STDOUT)
    after=snapshot("backend")
    d={"scope":"mypy-incremental","source_before":before,"source_after":after,"exit_code":z.returncode,"total_ms":round((time.monotonic()-t)*1000),"full_gate_pending":True,"log":str(log)}
    p=run/"receipt.json";p.write_text(json.dumps(d,indent=2)+"\n")
    print(json.dumps(d|{"receipt":str(p)}))
    if z.returncode:
        with log.open("rb") as f:f.seek(max(0,log.stat().st_size-8192));print(f.read().decode(errors="replace"),file=sys.stderr)
    return z.returncode if z.returncode>=0 else 1
def main():
    os.umask(0o077)
    p=argparse.ArgumentParser(description=__doc__);p.add_argument("action",choices=("snapshot","status","mypy"));p.add_argument("scope",choices=PATHS,nargs="?",default="backend");a=p.parse_args()
    if a.action=="mypy":return mypy_iter()
    print(json.dumps(snapshot(a.scope) if a.action=="snapshot" else status(a.scope),ensure_ascii=False));return 0
if __name__=="__main__":sys.exit(main())
