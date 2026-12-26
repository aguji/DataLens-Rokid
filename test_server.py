import unittest
from concurrent.futures import ThreadPoolExecutor
from io import BytesIO
from tempfile import TemporaryDirectory
from pathlib import Path
from openpyxl import load_workbook
from fastapi.testclient import TestClient
import server as s


def modify(cell,value):
    wb=load_workbook(BytesIO(s.sample()))
    wb.active[cell]=value
    out=BytesIO()
    wb.save(out)
    return out.getvalue()


class Tests(unittest.TestCase):
    def setUp(self):
        tmp=TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        s.DB=Path(tmp.name)/'test.db'
        s.initialize()
        self.client=TestClient(s.app)
        self.upload(s.sample())
        self.start()

    def req(self,path,key='',body=None,code=200):
        r=self.client.request('GET' if body is None else 'POST',path,json=body,headers={'Authorization':'Bearer '+key})
        self.assertEqual(r.status_code,code,r.text)
        return r.json()

    def upload(self,data):
        form={'basis':'未扣退款'}
        for _ in range(2):
            r=self.client.post('/import',files={'file':('demo.xlsx',data)},data=form,headers={'Authorization':'Bearer '+s.ADMIN})
            self.assertEqual(r.status_code,200,r.text)
            form['approve']=r.json()['version']

    def start(self):
        join=self.req('/meeting/start',s.ADMIN,{'public':['净额']})['join']
        self.d,self.p=[self.req('/join','',dict(join=join,role=k,device_id='test'))['token'] for k in ('device','phone')]

    def pair(self):
        a=self.req('/screen/request','',{})
        self.req('/pair',self.p,a)
        self.req('/pair',self.p,a,409)
        self.scr=self.req('/screen/pair-status',a['screen_session'])['screen_token']
        self.req('/screen/pair-status',a['screen_session'],code=403)

    def query(self,text='河西店净额',ctx=None):
        return self.req('/query',self.d,dict(text=text,context=ctx))

    def prep(self):
        self.pair()
        b=dict(self.query(),op='x')
        a=self.req('/prepare',self.d,b)
        self.assertEqual(a['preview_id'],self.req('/prepare',self.d,b)['preview_id'])
        return a

    def test_query(self):
        a=self.query('河西店实收')
        self.assertEqual(a['growth'],'21.4')
        b=self.query('扣掉退款呢',a)
        self.assertEqual(b['growth'],'20.0')
        self.assertEqual(self.query('那东湖呢',b)['growth'],'-10.0')
        self.req('/query',self.d,dict(text='河西和东湖实收'),409)
        self.req('/prepare',self.d,dict(b,op='a'),409)

    def test_replace(self):
        a=self.prep()
        self.upload(modify('C3',52000))
        self.req('/publish',self.d,a,403)
        self.start()
        self.assertEqual(self.query()['cents'][1],4900000)

    def test_permissions(self):
        self.pair()
        for text in ['河西退款','河西实收']:
            self.req('/prepare',self.d,dict(self.query(text),op='1'),409)
        self.req('/query',self.scr,{},403)
        self.req('/admin',self.p,code=403)

    def test_glasses_approval(self):
        a=self.req('/device/request','',{})
        self.assertEqual(self.req('/device/status',a['session']),{})
        self.req('/device/approve',self.p,a,403)
        self.req('/device/approve',s.ADMIN,a)
        self.req('/device/approve',s.ADMIN,a,409)
        b=self.req('/device/status',a['session'])
        self.req('/device/status',a['session'],code=403)
        self.req('/query',self.d,{'text':'河西净额'},403)
        self.d=b['token']
        self.assertEqual(self.query(b['shops'][0]+'实收')['growth'],'21.4')
        self.assertEqual(self.req('/publish',self.d,self.prep())['state'],'publishing')

    def test_editor_origin(self):
        for origin in ('https://aiui.rokid.com','https://other.example'):
            r=self.client.options('/device/request',headers={'Origin':origin,
                'Access-Control-Request-Method':'POST','Access-Control-Request-Headers':'authorization,content-type'})
            self.assertEqual(r.status_code,200 if origin=='https://aiui.rokid.com' else 400)

    def test_question_relay(self):
        question={'text':'扣掉退款呢'}
        self.req('/phone/question',self.d,question,403)
        for text in ('确认展示','先别展示','取消','投屏','  '):
            self.req('/phone/question',self.p,{'text':text},409)
        self.req('/phone/question',self.p,question)
        self.req('/device/question',self.p,{},403)
        self.assertEqual(self.req('/device/question',self.d,{}),question)
        self.assertEqual(self.req('/device/question',self.d,{}),{'text':''})
        self.prep()
        self.req('/phone/question',self.p,question,409)

    def test_voice_validation(self):
        self.req('/speech','',{},403)
        for data in ('abc','*'*256001,'AAAA'):
            self.req('/speech',self.p,{'pcm':data},422)
        ctx=self.query('河西店这周实收多少')
        self.req('/query',self.d,dict(text='西湖店净额',context=ctx),409)
        self.assertEqual(self.query('扣掉退款那',ctx)['growth'],'20.0')

    def test_breakdown(self):
        for shop,values in [('河西',(800000,900000,100000)),('东湖',(-300000,-100000,200000))]:
            a=self.query(shop+'店净额')
            b=self.query('变化分析',a)
            self.assertTrue(b['explain'])
            self.assertEqual(tuple(b['analysis'][k] for k in ('delta','grossDelta','refundDelta')),values)
            self.assertEqual(values[0],values[1]-values[2])
        self.req('/query',self.d,{'text':'为什么下降'},409)
        self.req('/query',self.d,{'text':'为什么下降','context':dict(a,expires=0)},409)

    def test_basis_and_zero(self):
        self.upload(modify('C2',2000))
        self.start()
        a=self.query()
        self.assertIsNone(a['growth'])
        self.assertEqual(a['analysis']['delta'],4800000)
        form={'basis':'已扣退款'}
        data=s.sample()
        for _ in range(2):
            res=self.client.post('/import',files={'file':('demo.xlsx',data)},data=form,headers={'Authorization':'Bearer '+s.ADMIN})
            form['approve']=res.json()['version']
        self.start()
        self.assertEqual(self.query()['analysis'],{'delta':900000,'basis':'已扣退款'})

    def test_private_fields(self):
        a=self.prep()
        self.assertNotIn('analysis',self.req('/preview/current',self.p)['card'])
        self.req('/publish',self.d,a)
        self.assertEqual(set(self.req('/screen/current',self.scr)),{'shop','metric','week','previous','cents','unit','publish_id','receipt'})

    def test_publish(self):
        a=self.prep()
        self.assertFalse(self.req('/screen/current',self.scr))
        with ThreadPoolExecutor(2) as ex:
            x,y=ex.map(lambda t:self.req('/publish',t,a),[self.d,self.p])
        self.assertEqual(x,y)
        self.assertEqual(x['state'],'publishing')
        self.assertEqual(self.req('/cancel',self.d,a),x)
        chart=self.req('/screen/current',self.scr)
        self.assertNotIn('columns',chart)
        self.req('/screen/receipt',self.scr,chart)
        self.assertEqual(self.req('/status?preview_id='+a['preview_id'],self.p)['state'],'drawn')

    def test_cancel(self):
        a=self.prep()
        self.req('/cancel',self.p,a)
        self.assertEqual(self.req('/publish',self.d,a)['state'],'cancelled')
        self.assertFalse(self.req('/screen/current',self.scr))

    def test_repair(self):
        a=self.prep()
        old=self.scr
        self.pair()
        self.req('/screen/current',old,code=403)
        self.assertEqual(self.req('/publish',self.p,a)['state'],'expired')

    def test_expiry(self):
        a=self.prep()
        with s.closing(s.sqlite3.connect(s.DB)) as c, c:
            c.execute('UPDATE preview SET deadline=0')
        self.assertEqual(self.req('/publish',self.d,a)['state'],'expired')

    def test_change_store(self):
        a=self.prep()
        ctx=self.req('/preview/current',self.p)['card']
        ctx['expires']=s.time.time()+30
        self.assertEqual(self.query('那东湖呢',ctx)['cents'][1],2700000)
        self.assertEqual(self.req('/publish',self.p,a)['state'],'cancelled')

    def test_missing_refunds(self):
        self.upload(modify('D1','其他'))
        self.start()
        self.assertEqual(self.query('河西店实收')['growth'],'21.4')
        self.req('/query',self.d,dict(text='河西店净额'),409)

    def test_receipt_timeout(self):
        a=self.prep()
        self.req('/publish',self.p,a)
        with s.closing(s.sqlite3.connect(s.DB)) as c, c:
            c.execute('UPDATE preview SET deadline=0')
        self.assertFalse(self.req('/screen/current',self.scr))
        self.assertEqual(self.req('/status?preview_id='+a['preview_id'],self.d)['state'],'failed')

    def test_anomalies(self):
        for cell,val in [('D2',-1),('B3','2026-12-07'),('C2',None)]:
            with self.assertRaises(ValueError):
                s.parse(modify(cell,val),'未扣退款',{})
        self.assertIsNone(s.change(0,500))
        self.assertEqual(s.parse(modify('C1','总额（万元）'),'未扣退款',{'实收':'总额（万元）'})[0][0][2],42000000000)


if __name__=='__main__':
    unittest.main()
