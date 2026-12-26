"""Verify a DataLens HTTPS server before producing the two AIUI distributions."""
import argparse
import json
from pathlib import Path
import ssl
import subprocess
import sys
import urllib.request
from urllib.parse import urlsplit


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


def verify(origin, ca=None):
    url=urlsplit(origin)
    if (url.scheme!="https" or not url.hostname or url.username is not None or
            url.path not in ("","/") or url.query or url.fragment or url.port==0 or
            any(c.isspace() or c in '\\<>"?#' for c in origin)):
        raise ValueError("请指定不含帐号、路径或参数的 HTTPS 服务地址")
    opener=urllib.request.build_opener(NoRedirect(),urllib.request.HTTPSHandler(
        context=ssl.create_default_context(cafile=ca)))
    origin=origin.rstrip("/")
    with opener.open(origin+"/healthz",timeout=10) as response:
        if json.loads(response.read(4096))!={"service":"datalens","api":2,"status":"ok"}:
            raise ValueError("服务标识或接口版本不匹配")
    headers={"Origin":"https://aiui.rokid.com","Access-Control-Request-Method":"POST",
             "Access-Control-Request-Headers":"authorization,content-type"}
    for path in ("/device/request","/query","/prepare","/publish"):
        request=urllib.request.Request(origin+path,headers=headers,method="OPTIONS")
        with opener.open(request,timeout=10) as response:
            if response.headers.get("Access-Control-Allow-Origin")!=headers["Origin"]:
                raise ValueError("服务未允许 AIUI Studio 来源")
    return origin


if __name__=="__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("origin")
    args=parser.parse_args()
    origin=verify(args.origin)
    build=Path(__file__).resolve().parent/"aiui"/"build.py"
    subprocess.run([sys.executable,str(build),origin],check=True)
    print("HTTPS and AIUI preflight OK:",origin,build.parent/"cloud")
