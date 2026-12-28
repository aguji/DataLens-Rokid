// Run with Node 24. The wx transport is simulated, not a device runtime.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as mock from './storesystem/utils/mock.js'
const read = name => readFileSync(new URL('./storesystem/'+name,import.meta.url),'utf8')
const pages = JSON.parse(read('app.json')).pages
assert.equal(pages.length,8)
const scripts = {}
for(const page of pages) {
  const code = read(page+'.ink').split('<script setup>')[1].split('</script>')[0]
  scripts[page] = new Function(code.replace(/^import .*$/gm,'').replace('export default','return'))
}
const orders = scripts['pages/orders/orders']()
orders.data.phase='loaded'
orders.data.pageMode='list'
orders.setData = patch => Object.assign(orders.data,patch)
let backs=0
const back={code:'Backspace',preventDefault(){backs++}}
orders.onKeyDown(back)
orders.onKeyUp(back)
orders.onKeyUp({code:'Enter',preventDefault(){assert.fail()}})
assert.equal(backs,1)
assert.equal(orders.data.pageMode,'filter')
const trend=scripts['pages/store-trend/store-trend']()
trend.setData=patch=>Object.assign(trend.data,patch)
trend.loadData=()=>{}
for(const param of ['storeId','store_id']){
  trend.onLoad({[param]:'6'})
  assert.equal(trend.data.storeId,'6')
}
for(const [rank,key,get,count] of [
  [mock.mockStoresRank,'store_id',mock.mockStoreTrend,8],
  [mock.mockEmployeesRank,'employee_id',mock.mockEmployeeTrend,10]
]){
  assert.equal(rank.data.length,count)
  for(const item of rank.data){
    const rows=get(String(item[key])).data
    assert.equal(rows.length,6)
    assert.equal(rows.at(-1).gmv,item.net_gmv)
  }
  assert.deepEqual(get('999').data,[])
}
for(const a of mock.mockBusinessAlerts.data){
  const label=a.target_type==='store' ? mock.mockStoresRank.data.find(r=>r.store_id===a.target_id)?.store
    : mock.mockEmployeesRank.data.find(r=>r.employee_id===a.target_id)?.employee_name
  assert.equal(label,a.target_name)
}
const rows=mock.mockOrders({transaction_type:'ALL'}).data.rows
for(const r of rows) {
  const detail=mock.mockOrderDetail(r.transaction_type,String(r.id)).data
  assert.deepEqual(detail,{...r,product_sku:r.sku})
}
assert.equal(mock.mockOrderDetail('REFUND',1001).data,null)
const api=read('utils/api.js').replace("import wx from 'wx'",'const wx=globalThis.testWx')
  .replace("import { API_BASE } from './config.js'","const API_BASE='https://demo.invalid'")
  .replace("'./mock.js'",JSON.stringify(new URL('./storesystem/utils/mock.js',import.meta.url).href))
globalThis.testWx={request:opts=>opts.success({statusCode:200,data:{data:[42]}})}
const client=await import('data:text/javascript;base64,'+Buffer.from(api).toString('base64'))
assert.deepEqual((await client.fetchStoresRank()).data,[42])
globalThis.testWx.request=opts=>opts.fail({errMsg:'offline'})
assert.equal((await client.fetchStoresRank()).meta.mock,true)
console.log('OK',pages.length,'pages, 18 trends,',rows.length,'orders, alerts, navigation, wx stub')
