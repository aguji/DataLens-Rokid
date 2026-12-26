from datetime import date, datetime, timedelta
from decimal import Decimal, ROUND_HALF_UP
from io import BytesIO
from zipfile import ZipFile
import re

from openpyxl import Workbook, load_workbook

FIELDS = {"门店": ["门店","门店名称","店名"], "周一": ["周一","周开始日期","周起始日"],
          "实收": ["实收","实收金额"], "退款": ["退款","退款金额"], "净额": ["净额","净销售额"]}


def sample():
    book = Workbook()
    ws = book.active
    ws.append(["门店","周一","实收（元）","退款（元）"])
    for store, rows in [("河西店",[(42000,2000),(51000,3000)]),
                        ("东湖店",[(32000,2000),(31000,4000)])]:
        for day, amounts in zip([7,14], rows):
            ws.append([store,date(2026,12,day),*amounts])
    for col in "ABCD":
        ws.column_dimensions[col].width = 19
    out = BytesIO()
    book.save(out)
    return out.getvalue()


def parse(data, basis, mapping):
    if len(data)>5_000_000 or sum(f.file_size for f in ZipFile(BytesIO(data)).infolist())>25_000_000:
        raise ValueError("文件过大")
    if basis not in ("未扣退款","已扣退款"):
        raise ValueError("请确认实收口径")
    book = load_workbook(BytesIO(data), read_only=True, keep_links=False)
    try:
        ws = book.worksheets[0]
        if (ws.max_column or 0)>100 or (ws.max_row or 0)>10001:
            raise ValueError("最多 100 列、10000 行数据")
        it = ws.values
        cols = {}
        for i, raw in enumerate(next(it)):
            title = str(raw or "").strip()
            name = re.sub(r"[（(]万?元[）)]$", "", title)
            for key, aliases in FIELDS.items():
                if (title==mapping[key] if mapping.get(key) else name in aliases):
                    if key in cols or i in [v[0] for v in cols.values()]:
                        raise ValueError("列映射冲突 "+key)
                    cols[key] = (i,title,1000000 if "万元" in title else 100)
        for k in ["门店","周一","实收",*[x for x in mapping if mapping[x]]]:
            if k not in cols:
                raise ValueError("缺列 "+k)
        records = {}
        for n,row in enumerate(it,2):
            if all(v is None for v in row):
                continue
            def read(k):
                return row[cols[k][0]] if k in cols else None

            def money(k):
                v = read(k)
                if v is None and k!="实收":
                    return None
                if not isinstance(v,(int,float)) or isinstance(v,bool) or abs(v)>10**10:
                    raise ValueError(f"第 {n} 行{k}须为数字，请将公式粘贴为值")
                if k=="退款" and v<0:
                    raise ValueError(f"第 {n} 行退款为负，请核对冲销")
                return int((Decimal(str(v))*cols[k][2]).quantize(Decimal(1),ROUND_HALF_UP))

            shop = str(read("门店") or "").strip()
            day = read("周一")
            if isinstance(day,datetime):
                day = day.date()
            if isinstance(day,str):
                day = date.fromisoformat(day)
            if not shop or len(shop)>40 or shop.startswith("=") or not isinstance(day,date) or day.weekday():
                raise ValueError(f"第 {n} 行请核对门店和周一日期")
            if (shop,day) in records:
                raise ValueError(f"第 {n} 行门店与周次重复")
            gross, refund, net = map(money,["实收","退款","净额"])
            calc = gross if basis=="已扣退款" else None if refund is None else gross-refund
            if net is not None and calc is not None and net!=calc:
                raise ValueError(f"第 {n} 行净额与试算不一致，暂停导入")
            if "净额" in cols and net is None:
                raise ValueError(f"第 {n} 行缺净额")
            records[shop,day] = (gross,refund,net if net is not None else calc)
        if not records:
            raise ValueError("没有数据")
        week = max(d for _,d in records)
        rows = [(s,d.isoformat(),*v) for (s,d),v in records.items()]
        return rows, dict(week=str(week),previous=str(week-timedelta(days=7)),basis=basis,
                          columns={k:v[1] for k,v in cols.items()},count=len(rows))
    finally:
        book.close()


def change(a,b):
    if a<=0:
        return None
    return str((Decimal(b-a)*100/a).quantize(Decimal("0.1"),ROUND_HALF_UP))
