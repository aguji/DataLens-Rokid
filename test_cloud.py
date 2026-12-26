"""Exercise the real demo launcher on loopback using a temporary project copy."""
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import time
import unittest
import urllib.request
import urllib.error

class CloudDemo(unittest.TestCase):
    def test_private_demo(self):
        opener=urllib.request.build_opener(urllib.request.ProxyHandler({}))
        def call(path,body=None,auth=None):
            headers={"Content-Type":"application/json"}
            if auth:
                headers["Authorization"]="Bearer "+auth
            req=urllib.request.Request("http://127.0.0.1:8765"+path,
                data=None if body is None else json.dumps(body).encode(),headers=headers)
            with opener.open(req,timeout=4) as res:
                return json.load(res)
        with tempfile.TemporaryDirectory() as tmp:
            root=Path(tmp)
            for name in ["server.py","speech.py","report.py","codespace.py"]:
                shutil.copy(Path(__file__).parent/name,root)
            (root/"web").mkdir()
            proc=subprocess.Popen([sys.executable,"codespace.py"],cwd=tmp)
            try:
                for _ in range(60):
                    if proc.poll() is not None:
                        self.fail("Could not start sample service. Check port 8765.")
                    if (root/".datalens/admin").exists():
                        try:
                            if call("/healthz")["service"]=="datalens":break
                        except urllib.error.URLError:pass
                    time.sleep(.25)
                else:self.fail("Service startup timeout")
                key=(root/".datalens/admin").read_text().strip()
                for path in ["/import","/speech"]:
                    with self.assertRaises(urllib.error.HTTPError) as e:call(path,{},key)
                    self.assertEqual(e.exception.code,403)
                with self.assertRaises(urllib.error.HTTPError) as e:call("/admin")
                self.assertEqual(e.exception.code,403)
                meeting=call("/meeting/start",{"public":["净额"]},key)
                device=call("/device/request",{})
                call("/device/approve",{"code":device["code"]},key)
                token=call("/device/status",auth=device["session"])["token"]
                res=call("/query",{"text":"河西店净额"},token)
                self.assertEqual(res["cents"],[4000000,4800000])
                self.assertEqual(res["growth"],"20.0")
                call("/meeting/end",{},key)
            finally:
                proc.terminate()
                proc.wait(timeout=6)

if __name__=="__main__":
    unittest.main()
