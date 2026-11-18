"""Package the current verified runtime files, excluding source tests and credentials."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
import hashlib
import json

root = Path(__file__).resolve().parents[1]
out = root / "release" / "tc-lens-signin-2026-10-30"
out.mkdir(parents=True, exist_ok=True)

def archive(name, items):
    entries = {}
    with ZipFile(out / name, "w", ZIP_DEFLATED) as bundle:
        for path, target in sorted(items, key=lambda item: item[1]):
            data = path.read_bytes()
            bundle.writestr(target, data)
            entries[target] = hashlib.sha256(data).hexdigest()
    with ZipFile(out / name) as bundle:
        assert bundle.testzip() is None
        for target, digest in entries.items():
            assert hashlib.sha256(bundle.read(target)).hexdigest() == digest
    return {"sha256": hashlib.sha256((out / name).read_bytes()).hexdigest(), "files": entries}

browser = root / "frontend/dist/frontend/browser"
assert (browser / "index.html").is_file(), "Build frontend first"
manifest = {"frontend.zip": archive("frontend.zip", [(p, p.relative_to(browser).as_posix()) for p in browser.rglob("*") if p.is_file()])}
plugin = root / "wordpress-plugin/tcnexus-lms"
runtime = [(p, "tcnexus-lms/" + p.relative_to(plugin).as_posix()) for p in plugin.rglob("*")
           if p.is_file() and (p.suffix in {".php", ".js", ".css", ".svg", ".png", ".jpg", ".woff", ".woff2"} or p.name in {"LICENSE", "PROVENANCE.md", "composer.json"})
           and "tests" not in p.relative_to(plugin).parts]
manifest["tcnexus-lms.zip"] = archive("tcnexus-lms.zip", runtime)
(out / "manifest.json").write_text(json.dumps(manifest, indent=2), encoding="utf-8")
for name, data in manifest.items():
    print(f"{name}: {len(data['files'])} verified files; SHA256 {data['sha256']}")
