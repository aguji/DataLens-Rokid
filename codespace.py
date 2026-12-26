"""Sample-only Codespaces launcher. Keep admin credentials and DB out of Git."""
import os
from pathlib import Path
import secrets
import socket
import time
from collections import deque

from fastapi.responses import JSONResponse
import uvicorn

ROOT=Path(__file__).resolve().parent


def restrict(app):
    requests=deque()

    @app.middleware("http")
    async def demo_guard(request,call_next):
        if request.method=="POST":
            if request.url.path in ("/import","/speech"):
                return JSONResponse({"detail":"云端演示只用虚构周报和文本输入"},403)
            size=request.headers.get("content-length","")
            if not size.isdigit() or len(size)>6 or int(size)>16384 or "transfer-encoding" in request.headers:
                return JSONResponse({"detail":"请求体无效或过大"},413)
        now=time.monotonic()
        while requests and requests[0]<now-60:
            requests.popleft()
        if len(requests)>=450:
            return JSONResponse({"detail":"请稍后重试"},429)
        requests.append(now)
        response=await call_next(request)
        response.headers["Cache-Control"]="no-store"
        return response


def seed(server):
    with server.closing(server.sqlite3.connect(server.DB)) as db,db:
        if server.meta(db):
            return
        rows,m=server.parse(server.sample(),"未扣退款",{})
        m.update(version=server.uid(),trial=rows)
        db.executemany("INSERT INTO sales VALUES (?,?,?,?,?)",rows)
        db.execute("INSERT INTO report VALUES (?)",(server.json.dumps(m),))


def main():
    folder=ROOT/".datalens"
    folder.mkdir(mode=0o700,exist_ok=True)
    with socket.socket() as sock:
        sock.bind(("127.0.0.1",8765))
        key=folder/"admin"
        with key.open("w",encoding="ascii") as f:
            key.chmod(0o600)
            f.write(secrets.token_urlsafe(36)+"\n")
        os.environ.update(DATALENS_ADMIN=key.read_text().strip(),DATALENS_DB=str(folder/"sample.db"))
        import server
        server.initialize()
        seed(server)
        restrict(server.app)
        print("DataLens demo | port 8765 | admin key in .datalens/admin",flush=True)
        config=uvicorn.Config(server.app,access_log=False,proxy_headers=False)
        uvicorn.Server(config).run(sockets=[sock])


if __name__=="__main__":
    main()
