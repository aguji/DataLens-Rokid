"""Single process entry point behind an HTTPS reverse proxy."""
import os
from pathlib import Path

import uvicorn


def main():
    key=os.getenv("DATALENS_ADMIN","")
    if len(key)<32 or not key.isascii() or any(c.isspace() for c in key):
        raise SystemExit("Set a random DATALENS_ADMIN of at least 32 ASCII characters.")
    db=Path(os.environ.get("DATALENS_DB",""))
    if not db.is_absolute() or not db.parent.is_dir() or db.is_dir():
        raise SystemExit("Set DATALENS_DB to an absolute file on a persistent volume.")
    import server
    server.initialize()
    uvicorn.run(server.app,host=os.getenv("DATALENS_BIND","127.0.0.1"),
                port=int(os.getenv("PORT","8765")),access_log=False,proxy_headers=False)


if __name__=="__main__":
    main()
