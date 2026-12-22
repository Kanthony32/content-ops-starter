#!/usr/bin/env python3
"""Get an exact copy of the live HoopThink source by downloading only what changed.

This repo already holds nearly every file. The Site Source artifact is still the source of
truth: a file counts as current only when its sha256 matches the artifact's own listing.

  1. Save the artifact's list_files answer as list.json, then:
       python3 scripts/site_sync.py plan  list.json       paths to read, in ready-made batches
  2. Read those batches with read_file (paths=[...]). The files it saves can keep any name:
       python3 scripts/site_sync.py apply list.json DIR   puts each one in place by its sha256
     It ends "SYNC EXACT" only when every file matches. Never build or deploy before that.
     It refuses to touch your own unpublished edits; add --backup DIR2 to move them aside.
  3. After editing and check_site, save a NEW list_files answer as fresh.json, then:
       python3 scripts/site_sync.py changed fresh.json    exactly what to publish and to remove
     It stops if a scheduled publisher changed the source since step 2.
"""
import hashlib, json, pathlib, shutil, subprocess, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
KEEP = ("site/", "tools/")
STATE = ROOT / ".site_sync.json"  # what the last exact sync looked like (not committed)
BATCH_FILES, BATCH_BYTES = 32, 4_000_000


def sha(p):
    return hashlib.sha256(p.read_bytes()).hexdigest()


def listing(path):
    """Takes the raw answer in any wrapping: plain JSON, or the saved tool result."""
    raw = json.loads(pathlib.Path(path).read_text(encoding="utf-8"))
    if isinstance(raw, list):
        text = next(b["text"] for b in raw if '"files"' in b.get("text", ""))
        raw = json.JSONDecoder().raw_decode(text[text.index("{"):])[0]
    want = {f["path"]: f for f in raw["files"]
            if f["path"] in ("manifest.txt", "netlify.toml") or f["path"].startswith(KEEP)}
    if len(want) < 100 or "site/index.html" not in want:
        sys.exit(f"STOP: the listing has only {len(want)} site files, so it isn't the full Site Source")
    for p in want:
        if ".." in pathlib.PurePosixPath(p).parts:
            sys.exit(f"STOP: unsafe path {p}")
    return raw.get("version", "?"), want


def stale(want):
    return [p for p, f in want.items() if not (ROOT / p).is_file() or sha(ROOT / p) != f["sha256"]]


def extra(want):
    have = [str(p.relative_to(ROOT)) for d in KEEP for p in (ROOT / d).rglob("*") if p.is_file()]
    return [p for p in have if p not in want and "__pycache__" not in p]


def base():
    """sha256 of every file as last synced, or as committed when nothing was synced yet."""
    if STATE.exists():
        return json.loads(STATE.read_text())
    git = lambda *a: subprocess.run(["git", "-C", str(ROOT), *a], capture_output=True, check=True).stdout
    names = git("ls-files", "-z", "--", *KEEP, "manifest.txt", "netlify.toml").decode().split("\0")
    dirty = set(git("diff", "--name-only", "-z", "HEAD").decode().split("\0"))
    return {"version": None, "files": {n: hashlib.sha256(git("show", f"HEAD:{n}")).hexdigest() if n in dirty else sha(ROOT / n)
                                       for n in names if n and (n in dirty or (ROOT / n).exists())}}


def main():
    argv, backup = sys.argv[1:], None
    if "--backup" in argv:
        k = argv.index("--backup"); backup = argv[k + 1] if len(argv) > k + 1 else sys.exit("--backup needs a folder"); del argv[k:k + 2]
    if not argv or argv[0] not in ("plan", "apply", "changed") or len(argv) != (3 if argv[0] == "apply" else 2):
        sys.exit(__doc__)
    cmd, (version, want), was = argv[0], listing(argv[1]), base()
    need = stale(want)

    if cmd == "changed":
        if was["version"] is None:
            sys.exit("STOP: no exact sync yet. Run plan and apply first")
        if was["version"] != version:
            sys.exit(f"STOP: the Site Source moved from {was['version']} to {version}. Save your edits with\n"
                     "  plan, then apply --backup DIR, redo the edit on the new copy, and check again")
        edited = [p for p in need if (ROOT / p).is_file()]
        new = [p for p in extra(want) if not (p.startswith("tools/") and p.endswith(".py"))]
        print(json.dumps({"base_version": version, "publish": sorted(edited + new), "remove": [p for p in need if p not in edited]}, indent=1))
        return

    if cmd == "apply":
        gone = extra(want)
        mine = [p for p in need + gone if (ROOT / p).is_file() and sha(ROOT / p) != was["files"].get(p)]
        if mine and not backup:
            print(f"STOP: {len(mine)} file(s) hold unpublished work this would overwrite or delete (nothing was changed):", *mine[:20], sep="\n  ")
            sys.exit("Publish them first, or run again with --backup DIR to move them aside")
        src = pathlib.Path(argv[2])
        if not src.is_dir():
            sys.exit(f"STOP: no folder {src}")
        blobs = {sha(p): p for p in src.rglob("*") if p.is_file()}
        lost = [p for p in need if want[p]["sha256"] not in blobs]
        if lost:
            print(f"SYNC INCOMPLETE (nothing was changed): {len(lost)} file(s) not in {src}:", *lost[:20], sep="\n  ")
            sys.exit(1)
        for p in mine:
            to = pathlib.Path(backup) / p; to.parent.mkdir(parents=True, exist_ok=True); shutil.copyfile(ROOT / p, to)
        for p in need:
            (ROOT / p).parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(blobs[want[p]["sha256"]], ROOT / p)
        for p in gone:
            (ROOT / p).unlink()
        if stale(want) or extra(want):
            sys.exit("STOP: the copy still doesn't match")
        STATE.write_text(json.dumps({"version": version, "files": {p: f["sha256"] for p, f in want.items()}}))
        print(f"SYNC EXACT: {len(want)} files match Site Source version {version}; {len(need)} updated, {len(gone)} removed" + (f"; your {len(mine)} edit(s) are in {backup}" if mine else ""))
        return

    batches, cur, size = [], [], 0
    for p in need:
        n = want[p]["size"]
        if cur and (len(cur) == BATCH_FILES or size + n > BATCH_BYTES):
            batches.append(cur); cur, size = [], 0
        cur.append(p); size += n
    if cur:
        batches.append(cur)
    print(f"version {version}: {len(want) - len(need)} of {len(want)} files already match; read {len(need)} in {len(batches)} batch(es)")
    for b in batches:
        print(json.dumps(b))


main()
