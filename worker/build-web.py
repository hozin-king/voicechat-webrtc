#!/usr/bin/env python3
"""Sematkan web.html ke worker.js sebagai const PAGE (satu berkas deploy)."""
import json
import pathlib
import re

base = pathlib.Path(__file__).parent
html = (base / "web.html").read_text()
src = (base / "worker.js").read_text()
page = "const PAGE = " + json.dumps(html) + ";\n"
if "const PAGE = " in src:
    src = re.sub(r"const PAGE = .*;\n", lambda m: page, src, count=1)
else:
    src = src.replace("const MAX_MSG = 64 * 1024;\n",
                      "const MAX_MSG = 64 * 1024;\n" + page)
route = '''    if ((url.pathname === "/" || url.pathname === "/index.html") && request.method === "GET") {
      return new Response(PAGE, { headers: {
        "content-type": "text/html; charset=utf-8",
        "cache-control": "public, max-age=300",
        "x-content-type-options": "nosniff",
        "referrer-policy": "no-referrer",
        "permissions-policy": "microphone=(self)",
      }});
    }
'''
if 'url.pathname === "/"' not in src:
    src = src.replace('    if (url.pathname === "/health")',
                      route + '    if (url.pathname === "/health")')
(base / "worker.js").write_text(src)
print("page bytes", len(html), "worker bytes", len(src))
