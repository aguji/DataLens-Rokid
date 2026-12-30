"""Single-instance sample only. No credentials or uploaded data in the image."""
import os
from pathlib import Path

import uvicorn

from codespace import restrict, seed


def create_app():
    key = os.environ.get("DATALENS_ADMIN", "")
    if len(key) < 32 or not key.isascii() or any(c.isspace() for c in key):
        raise SystemExit("Set DATALENS_ADMIN in Railway Variables (32+ random ASCII characters, no spaces).")
    os.umask(0o077)
    folder = Path(os.environ.get("RAILWAY_VOLUME_MOUNT_PATH") or "/tmp/datalens-demo")
    folder.mkdir(parents=True, mode=0o700, exist_ok=True)
    os.environ["DATALENS_DB"] = str(folder / "sample.db")
    import server
    server.initialize()
    seed(server)
    restrict(server.app)
    return server.app


if __name__ == "__main__":
    uvicorn.run(create_app(), host="0.0.0.0", port=int(os.getenv("PORT", "8080")),
                access_log=False, proxy_headers=False)
