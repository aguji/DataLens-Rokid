import hashlib
import base64
import binascii
import json
import os
import re
from pathlib import Path
import secrets
import socket
import sqlite3
import time
from contextlib import closing, contextmanager

from fastapi import FastAPI, HTTPException, Request, UploadFile, Form, Depends
from fastapi.responses import Response, FileResponse
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.cors import CORSMiddleware
import speech
from report import sample, parse, change

ROOT = Path(__file__).parent
DB = Path(os.environ.get("DATALENS_DB",ROOT/"meeting.db"))
app = FastAPI(docs_url=None,redoc_url=None,openapi_url=None)
app.add_middleware(CORSMiddleware, allow_origins=["https://aiui.rokid.com"],
                   allow_methods=["GET","POST"], allow_headers=["Authorization","Content-Type"])
app.mount("/assets", StaticFiles(directory=ROOT/"web"), name="assets")
ADMIN = os.getenv("DATALENS_ADMIN") or secrets.token_urlsafe()
NAME = "周会屏 A"


def check(ok,msg,status=409):
    if not ok:
        raise HTTPException(status,msg)


def uid():
    return secrets.token_urlsafe(20)


def initialize():
    with closing(sqlite3.connect(DB)) as c, c:
        c.executescript("""
        CREATE TABLE IF NOT EXISTS sales(shop,week,gross,refund,net,PRIMARY KEY(shop,week));
        CREATE TABLE IF NOT EXISTS report(info);
        CREATE TABLE IF NOT EXISTS preview(id PRIMARY KEY,op UNIQUE,card,state,deadline,pub UNIQUE);
        CREATE TABLE IF NOT EXISTS session(data);
        DELETE FROM session;
        DELETE FROM preview;
        """)
        c.execute("INSERT INTO session VALUES ('{}')")


def transaction():
    # One connection per request. FastAPI can resume dependency cleanup on a different worker.
    with closing(sqlite3.connect(DB,check_same_thread=False)) as c, c:
        c.row_factory = sqlite3.Row
        c.execute("BEGIN IMMEDIATE")
        s = json.loads(c.execute("SELECT data FROM session").fetchone()[0])
        now = time.time()
        c.execute("UPDATE preview SET state='expired' WHERE state='prepared' AND deadline<=?",(now,))
        c.execute("UPDATE preview SET state='failed' WHERE state='publishing' AND deadline<=?",(now,))
        yield c,s,now
        c.execute("UPDATE session SET data=?",(json.dumps(s),))


Tx = Depends(transaction,scope="function")


def token(r):
    return r.headers.get("authorization","").removeprefix("Bearer ")


def admin(r):
    check(secrets.compare_digest(token(r).encode(),ADMIN.encode()),"请用启动窗口中的管理密钥登录",403)


def auth(r,s,*roles):
    check(s.get("until",0)>time.time() and any(token(r)==s.get(k) for k in roles),"未授权或会议已结束，请重新连接",403)


def reset_screen(c,s):
    for k in ("screen","active","last_seen","current"):
        s.pop(k,None)
    c.execute("UPDATE preview SET state='expired' WHERE state='prepared'")
    c.execute("UPDATE preview SET state='failed' WHERE state='publishing'")


def meta(c):
    row = c.execute("SELECT info FROM report").fetchone()
    return json.loads(row[0]) if row else {}


@app.get("/healthz")
def health():
    with closing(sqlite3.connect(DB)) as c:
        c.execute("SELECT 1 FROM session").fetchone()
    return {"service":"datalens","api":2,"status":"ok"}


@app.get("/")
def home():
    return FileResponse(ROOT/"web/index.html")


@app.get("/sample.xlsx")
def template():
    return Response(sample(),media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")


@app.post("/import")
def upload(r:Request,file:UploadFile,basis:str=Form(),mapping:str=Form("{}"),approve:str=Form(""),tx=Tx):
    admin(r)
    c,s,_ = tx
    data = file.file.read(5000001)
    try:
        rows,m = parse(data,basis,json.loads(mapping))
    except ValueError as e:
        raise HTTPException(422,str(e))
    except Exception:
        raise HTTPException(422,"无法读取，请检查 XLSX 和列名")
    m["version"] = hashlib.sha256(data+json.dumps(m,sort_keys=True).encode()).hexdigest()
    m["trial"] = [row for row in rows if row[1] in (m["week"],m["previous"])][:6]
    if approve:
        check(approve==m["version"],"报表或映射已变，请重新试算")
        s.clear()
        c.execute("DELETE FROM preview")
        c.execute("DELETE FROM sales")
        c.executemany("INSERT INTO sales VALUES (?,?,?,?,?)",rows)
        c.execute("DELETE FROM report")
        c.execute("INSERT INTO report VALUES (?)",(json.dumps(m),))
    return m


@app.get("/admin")
def info(r:Request,tx=Tx):
    admin(r)
    c,s,_ = tx
    return dict(report=meta(c),join=s.get("join"),public=s.get("public"))


@app.post("/meeting/{action}")
def meeting(action:str,r:Request,b:dict,tx=Tx):
    admin(r)
    c,s,now = tx
    check(action in ("start","end"),"操作无效")
    s.clear()
    c.execute("DELETE FROM preview")
    if action=="start":
        check(meta(c),"请先确认导入报表")
        allowed = b.get("public")
        check(allowed in ([],["实收"],["净额"]),"每场最多授权一种指标，防止反推退款")
        s.update(join=secrets.token_hex(6),until=now+14400,public=allowed)
    return dict(join=s.get("join"))


@app.post("/join")
def join(b:dict,tx=Tx):
    c,s,now = tx
    check(s.get("until",0)>now and b.get("join")==s.get("join"),"请核对入会码",403)
    role = b.get("role")
    check(role in ("device","phone"),"角色错误")
    if role=="device":
        check(bool(b.get("device_id")),"缺少设备标识")
        s["device_id"] = b["device_id"]
    s[role] = uid()
    s.pop("question",None)
    return dict(token=s[role],week=meta(c)["week"])


@app.post("/device/request")
def request_device(tx=Tx):
    _,s,now=tx
    check(s.get("until",0)>now,"请在电脑新建会议")
    requests={k:v for k,v in s.get("devices",{}).items() if v[1]>now}
    check(len(requests)<30,"配对申请过多，请稍后重试")
    code=str(secrets.randbelow(900000)+100000)
    check(all(code!=v[0] for v in requests.values()),"请重新申请")
    key=uid()
    requests[key]=[code,now+120]
    s["devices"]=requests
    return dict(code=code,session=key)


@app.post("/device/approve")
def approve_device(r:Request,b:dict,tx=Tx):
    admin(r)
    c,s,now=tx
    key=next((k for k,(code,end) in s.get("devices",{}).items()
              if code==b.get("code") and end>now),None)
    check(key and now<s["until"],"眼镜码无效或已过期")
    s.update(devices={},approved=key,approval_end=now+45)
    return {"ok":True}


@app.get("/device/status")
def claim_device(r:Request,tx=Tx):
    c,s,now=tx
    key=token(r)
    if now<s.get("devices",{}).get(key,[None,0])[1]:
        return {}
    check(key==s.get("approved") and now<min(s["approval_end"],s["until"]),"眼镜码已失效",403)
    del s["approved"]
    c.execute("UPDATE preview SET state='cancelled' WHERE state='prepared'")
    s.update(device=uid(),device_id=uid())
    s.pop("question",None)
    shops=[x[0] for x in c.execute("SELECT DISTINCT shop FROM sales ORDER BY shop")]
    if "河西店" in shops:
        shops.insert(0,shops.pop(shops.index("河西店")))
    return dict(token=s["device"],shops=shops)


@app.post("/speech")
def transcribe(r:Request,b:dict):
    # Release SQLite before doing any model work.
    with contextmanager(transaction)() as (c,s,_):
        auth(r,s,"phone","device")
        shops=[row[0] for row in c.execute("SELECT DISTINCT shop FROM sales")]
    audio=b.get("pcm")
    check(isinstance(audio,str) and len(audio)<=256000,"语音格式错误或超过六秒",422)
    try:
        pcm=base64.b64decode(audio,validate=True)
    except (ValueError,binascii.Error):
        raise HTTPException(422,"无效音频编码")
    try:
        return {"text":speech.recognize(pcm,shops)}
    except ValueError as exc:
        raise HTTPException(422,str(exc))
    except (ImportError,RuntimeError,OSError):
        raise HTTPException(503,"识别服务忙或未安装，请改用文字")


@app.post("/phone/question")
def send_question(r:Request,b:dict,tx=Tx):
    c,s,now=tx
    auth(r,s,"phone")
    text=b.get("text")
    check("device" in s,"请先连接眼镜")
    check(isinstance(text,str) and 0<len(text.strip())<=40,"请输入 1 至 40 字")
    check(not re.search("展示|投屏|确认|发布|取消|不要|别",text),"这里只能发送查询，展示或取消请用按键")
    check(not c.execute("SELECT 1 FROM preview WHERE state IN ('prepared','publishing')").fetchone(),"请先处理已准备的展示")
    s["question"]=[text.strip(),now+60]
    return {"ok":True}


@app.post("/device/question")
def receive_question(r:Request,tx=Tx):
    _,s,now=tx
    auth(r,s,"device")
    text,end=s.pop("question",["",0])
    return {"text":text if end>now else ""}


@app.post("/screen/request")
def request_screen(tx=Tx):
    c,s,now = tx
    check(s.get("until",0)>now,"等待创建会议")
    pending = {k:v for k,v in s.get("pending",{}).items() if v[1]>now}
    check(len(pending)<30,"申请过多，请稍后重试")
    key = uid()
    code = str(secrets.randbelow(900000)+100000)
    check(all(code!=v[0] for v in pending.values()),"请重新申请")
    pending[key] = [code,now+180]
    s["pending"] = pending
    return dict(code=code,screen_session=key,name=NAME)


@app.post("/pair")
def pair(r:Request,b:dict,tx=Tx):
    c,s,now = tx
    auth(r,s,"phone")
    key = next((k for k,(code,end) in s.get("pending",{}).items() if code==b.get("code") and now<end),None)
    check(key,"配对码无效或已过期")
    reset_screen(c,s)
    s.update(pending={},claim=key,claim_until=now+60)
    return dict(name=NAME)


@app.get("/screen/pair-status")
def claim(r:Request,tx=Tx):
    c,s,now = tx
    key = token(r)
    if now<s.get("pending",{}).get(key,[None,0])[1]:
        return {}
    check(key==s.get("claim") and now<min(s["claim_until"],s["until"]),"请重新配对",403)
    del s["claim"]
    s.update(screen=uid(),target=uid(),last_seen=now)
    return dict(screen_token=s["screen"])


def card(c,s,shop,metric):
    check(metric in ("实收","净额","退款"),"请指定实收、净额或退款")
    m = meta(c)
    vals = []
    for day in (m["previous"],m["week"]):
        row = c.execute("SELECT * FROM sales WHERE shop=? AND week=?",(shop,day)).fetchone()
        check(row,f"{shop} 缺少 {day} 周报")
        val = row[{"实收":"gross","退款":"refund","净额":"net"}[metric]]
        check(val is not None,"缺少退款或净额列，无法核算")
        vals.append(val)
    return dict(shop=shop,metric=metric,week=m["week"],previous=m["previous"],cents=vals,
                growth=change(*vals),version=m["version"],target=s.get("target",""))


def private_analysis(c, result):
    previous, current = result["cents"]
    info = {"delta": current - previous, "basis": meta(c)["basis"]}
    if result["metric"] == "净额" and info["basis"] == "未扣退款":
        rows = c.execute(
            "SELECT gross, refund, net FROM sales WHERE shop=? AND week IN (?,?) ORDER BY week",
            (result["shop"], result["previous"], result["week"])
        ).fetchall()
        if len(rows)==2 and all(r is not None and g-r==n for g,r,n in rows):
            old, new = rows
            info.update(grossDelta=new["gross"]-old["gross"],
                        refundDelta=new["refund"]-old["refund"])
    return info


@app.post("/query")
def query(r:Request,b:dict,tx=Tx):
    c,s,now = tx
    auth(r,s,"device")
    text = str(b.get("text","")).strip()
    explain = text.rstrip("？?。 ") in ("为什么下降","为什么增长","变化分析","为什么下降了","为什么增长了","为什么")
    check(text and len(text)<=100,"请说门店和指标")
    check(not any(k in text for k in ("取消","别","不要","投屏","展示","上周","昨天","上月","今天")),"仅支持本场周报查数，展示与取消请用按键")
    shops = [row[0] for row in c.execute("SELECT DISTINCT shop FROM sales")]
    hits = [x for x in shops if (x.removesuffix("店") or x) in text]
    check(len(hits)<=1,"请只说一家门店")
    ctx = b.get("context") or {}
    check(isinstance(ctx,dict) and isinstance(ctx.get("expires",0),(float,int)),"请重新查询")
    if ctx.get("version")!=meta(c)["version"] or now>ctx.get("expires",0):
        ctx = {}
    shop = hits[0] if hits else ctx.get("shop")
    if explain:
        check(ctx.get("shop") in shops and ctx.get("metric") in ("实收","净额","退款"),"请先查询一家门店的指标")
        text = ctx["metric"]
    rest = text
    if hits:
        rest = text.replace(hits[0],"").replace(hits[0].removesuffix("店") or hits[0],"")
    check(re.fullmatch(r"(那|这周|本周|实收|净额|净销售额|扣掉退款|扣除退款|退款|呢|多少|是|的|查一下|请问|[，,？?。 ])*",rest),"请核对门店名称和指标")
    check(shop in shops,"请说出门店")
    metric = "净额" if any(k in text for k in ("净额","净销售","扣掉退款","扣除退款")) else "实收" if "实收" in text else "退款" if "退款" in text else ctx.get("metric")
    check(text and not ("实收" in rest and metric!="实收") and not ("净" in rest and "退款" in rest) and not ("实收" in rest and "退款" in rest),"请明确一个指标")
    c.execute("UPDATE preview SET state='cancelled' WHERE state='prepared'")
    result = card(c,s,shop,metric)
    return dict(result,expires=now+120,paired=now-s.get("last_seen",0)<10,
                analysis=private_analysis(c,result),explain=explain,
                allowed=metric in s["public"])


def status(row):
    check(row,"预览不存在",404)
    return dict(preview_id=row["id"],state=row["state"],publish_id=row["pub"])


@app.post("/prepare")
def prepare(r:Request,b:dict,tx=Tx):
    c,s,now = tx
    auth(r,s,"device")
    op = b.get("op")
    check(isinstance(op,str) and 0<len(op)<120,"缺少操作编号")
    item = card(c,s,b.get("shop"),b.get("metric"))
    check(all(b.get(k)==v for k,v in item.items()),"数据或目标屏已变，请重查")
    check(item["metric"] in s["public"],"本场未授权公开该指标")
    old = c.execute("SELECT * FROM preview WHERE op=?",(op,)).fetchone()
    if old:
        check(json.loads(old["card"])==item,"操作编号冲突")
        return status(old)
    check(now-s.get("last_seen",0)<10,"未连接会议屏")
    check(now<b.get("expires",0),"查询已过期")
    check(not c.execute("SELECT 1 FROM preview WHERE state IN ('prepared','publishing')").fetchone(),"已有待处理预览")
    pid = uid()
    c.execute("INSERT INTO preview VALUES (?,?,?,'prepared',?,NULL)",(pid,op,json.dumps(item),now+90))
    s["current"] = pid
    return dict(preview_id=pid,state="prepared")


@app.get("/preview/current")
def current(r:Request,tx=Tx):
    c,s,_ = tx
    auth(r,s,"phone")
    row = c.execute("SELECT * FROM preview WHERE id=?",(s.get("current"),)).fetchone()
    if not row:
        return {}
    m = meta(c)
    return dict(status(row),card=json.loads(row["card"]),name=NAME,basis=m["basis"],columns=m["columns"])


@app.get("/status")
def lookup(r:Request,preview_id:str,tx=Tx):
    c,s,_ = tx
    auth(r,s,"device","phone")
    return status(c.execute("SELECT * FROM preview WHERE id=?",(preview_id,)).fetchone())


@app.post("/publish")
@app.post("/cancel")
def decide(r:Request,b:dict,tx=Tx):
    c,s,now = tx
    auth(r,s,"device","phone")
    pid = b.get("preview_id")
    def find():
        return c.execute("SELECT * FROM preview WHERE id=?",(pid,)).fetchone()
    row = find()
    if status(row)["state"]=="prepared":
        if r.url.path=="/cancel":
            c.execute("UPDATE preview SET state='cancelled' WHERE id=?",(pid,))
        else:
            item = json.loads(row["card"])
            check(now-s.get("last_seen",0)<10 and item["target"]==s["target"],"目标屏离线")
            check(item["metric"] in s["public"],"禁止展示")
            c.execute("UPDATE preview SET state='publishing',pub=?,deadline=? WHERE id=?",(uid(),now+20,pid))
            s["active"] = pid
    return status(find())


@app.get("/screen/current")
def screen(r:Request,tx=Tx):
    c,s,now = tx
    auth(r,s,"screen")
    s["last_seen"] = now
    row = c.execute("SELECT * FROM preview WHERE id=? AND state IN ('publishing','drawn')",(s.get("active"),)).fetchone()
    if not row:
        return {}
    item = json.loads(row["card"])
    return dict(publish_id=row["pub"],receipt=row["state"]=="publishing",unit="元",
                **{k:item[k] for k in ("shop","metric","week","previous","cents")})


@app.post("/screen/receipt")
def receipt(r:Request,b:dict,tx=Tx):
    c,s,_ = tx
    auth(r,s,"screen")
    check(c.execute("UPDATE preview SET state='drawn' WHERE id=? AND pub=? AND state IN ('publishing','drawn')",
                    (s.get("active"),b.get("publish_id"))).rowcount,"回执无效")
    return {"state":"drawn"}


def run_server():
    import uvicorn
    cert=os.getenv("DATALENS_CERT")
    key=os.getenv("DATALENS_KEY")
    if bool(cert)!=bool(key):
        raise SystemExit("请同时指定 DATALENS_CERT 和 DATALENS_KEY，已停止启动。")
    if cert:
        import ssl
        ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER).load_cert_chain(cert,key)
    lan = os.getenv("LAN")=="1"
    host="0.0.0.0" if lan else "127.0.0.1"
    protocol="https" if cert else "http"
    # A second launch must not invalidate the meeting on an already occupied port.
    with socket.socket() as probe:
        probe.bind((host,8765))
    initialize()
    print(f"{protocol}://127.0.0.1:8765/   管理密钥", "已通过环境配置" if os.getenv("DATALENS_ADMIN") else ADMIN,flush=True)
    if lan:
        for ip in socket.gethostbyname_ex(socket.gethostname())[2]:
            print(f"{protocol}://{ip}:8765/?phone")
    uvicorn.run(app,host=host,port=8765,access_log=False,
                ssl_certfile=cert,ssl_keyfile=key)


if __name__=="__main__":
    run_server()
