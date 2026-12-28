<script def>
{
  "navigationBarTitleText": "员工排行"
}
</script>

<script setup>
import wx from 'wx'
import { fetchEmployeesRank } from '../../utils/api.js'
import { formatYuan, formatInt, truncate } from '../../utils/format.js'

function isMockMode() {
  return typeof globalThis !== 'undefined' && globalThis.__USING_MOCK === true
}

export default {
  data: {
    phase: 'loading',
    errorMsg: '',
    employees: [],
    selectedIdx: 0,
    boundaryHint: '',
    isMock: false,
  },

  onLoad() {
    this.loadData()
  },

  async loadData() {
    this.setData({ phase: 'loading', errorMsg: '' })
    try {
      const res = await fetchEmployeesRank('', 100)
      const employees = (res.data || []).map(function(e) {
        return {
          employee_id: e.employee_id,
          rank: e.rank,
          name: truncate(e.employee || e.employee_name, 8),
          store: truncate(e.store_name, 8),
          gmv: formatYuan(e.gmv),
          avgOrder: formatYuan(e.avg_order_value),
        }
      })
      this.setData({
        phase: employees.length > 0 ? 'loaded' : 'empty',
        employees,
        selectedIdx: 0,
        boundaryHint: '',
        isMock: isMockMode(),
      })
    } catch (err) {
      this.setData({
        phase: 'error',
        errorMsg: err.message || '数据获取失败',
      })
    }
  },

  onKeyDown(event) {
    const code = event.code
    const phase = this.data.phase

    if (phase === 'error') {
      if (code === 'Enter') this.loadData()
      return
    }

    if (phase === 'empty') return
    if (phase !== 'loaded') return

    const maxIdx = this.data.employees.length - 1

    if (code === 'ArrowUp') {
      const idx = Math.max(0, this.data.selectedIdx - 1)
      this.setData({
        selectedIdx: idx,
        boundaryHint: idx === 0 ? '已是第一项' : '',
      })
    } else if (code === 'ArrowDown') {
      const idx = Math.min(maxIdx, this.data.selectedIdx + 1)
      this.setData({
        selectedIdx: idx,
        boundaryHint: idx === maxIdx ? '已是最后一项' : '',
      })
    } else if (code === 'Enter') {
      const emp = this.data.employees[this.data.selectedIdx]
      if (emp) {
        wx.navigateTo({ url: '/pages/employee-trend/employee-trend?employee_id=' + emp.employee_id })
      }
    }
  },

  onKeyUp(event) {
    const code = event.code
    const phase = this.data.phase
    if (phase !== 'loaded' && phase !== 'error') return
    if (code === 'ArrowUp' || code === 'ArrowDown' || code === 'Enter') {
      event.preventDefault()
    }
  },

  onRetry() {
    this.loadData()
  },
}
</script>

<page>
  <view class="page-root">
    <view class="status-line" ink:if="{{phase === 'loading'}}">
      <text class="status-text">正在获取员工排行…</text>
    </view>

    <view class="error-box" ink:if="{{phase === 'error'}}">
      <text class="error-title">数据获取失败</text>
      <text class="error-msg">{{errorMsg}}</text>
      <view class="retry-btn" bindtap="onRetry">
        <text class="retry-label">重试</text>
      </view>
    </view>

    <view class="empty-box" ink:if="{{phase === 'empty'}}">
      <text class="empty-text">暂无员工数据</text>
    </view>

    <view ink:if="{{phase === 'loaded'}}" class="content">
      <view class="header">
        <view class="header-left">
          <text ink:if="{{isMock}}" class="mock-tag">演示</text>
          <text class="title-label">员工排行</text>
        </view>
        <text class="back-hint">双击返回</text>
      </view>

      <scroll-view class="list-scroll" scroll-y="true" scroll-into-view="item-{{selectedIdx}}">
        <view class="list-item" ink:for="{{employees}}" ink:key="employee_id" id="item-{{index}}">
          <view class="rank-col">
            <text class="rank-num">{{item.rank}}</text>
          </view>
          <view class="item-body">
            <view class="item-top-row">
              <text class="item-name">{{item.name}}</text>
              <text class="item-store">{{item.store}}</text>
            </view>
            <view class="item-metrics">
              <text class="item-gmv">{{item.gmv}}</text>
              <text class="item-avg">客单 {{item.avgOrder}}</text>
            </view>
          </view>
          <view class="marker-col">
            <text ink:if="{{selectedIdx === index}}" class="item-arrow">▶</text>
          </view>
        </view>
      </scroll-view>

      <view class="hint-line">
        <text class="hint-text">{{boundaryHint || '▲▼选择 Enter趋势 双击返回'}}</text>
      </view>
    </view>
  </view>
</page>

<style>
:root {
  --c-primary: #40ff5e;
  --c-p72: rgba(64,255,94,0.72);
  --c-p48: rgba(64,255,94,0.48);
  --c-p24: rgba(64,255,94,0.24);
  --c-p12: rgba(64,255,94,0.12);
  --c-bg: #000000;
}

.page-root {
  display: flex;
  flex-direction: column;
  width: 480px;
  height: 352px;
  background-color: var(--c-bg);
  padding: 12px 16px;
  box-sizing: border-box;
}

.status-line {
  display: flex;
  align-items: center;
  justify-content: center;
  flex: 1;
}
.status-text {
  color: var(--c-p48);
  font-size: 14px;
}

.error-box {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  flex: 1;
  padding: 16px;
}
.error-title {
  color: var(--c-primary);
  font-size: 16px;
  font-weight: 500;
  margin-bottom: 8px;
}
.error-msg {
  color: var(--c-p72);
  font-size: 12px;
  margin-bottom: 16px;
  text-align: center;
}
.retry-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  border: 2px solid var(--c-p72);
  border-radius: 4px;
  padding: 6px 16px;
}
.retry-label {
  color: var(--c-primary);
  font-size: 11px;
  font-weight: 500;
}

.empty-box {
  display: flex;
  align-items: center;
  justify-content: center;
  flex: 1;
}
.empty-text {
  color: var(--c-p48);
  font-size: 14px;
}

.content {
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 328px;
}

.header {
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
  height: 28px;
}
.title-label {
  color: var(--c-p72);
  font-size: 11px;
  font-weight: 500;
}
.header-left {
  display: flex;
  flex-direction: row;
  align-items: center;
}
.mock-tag {
  color: var(--c-primary);
  font-size: 9px;
  border: 1px solid var(--c-p72);
  border-radius: 2px;
  padding: 0 3px;
  margin-right: 6px;
}
.back-hint {
  color: var(--c-p24);
  font-size: 10px;
}

.list-scroll {
  height: 260px;
}
.list-item {
  display: flex;
  flex-direction: row;
  align-items: center;
  height: 36px;
  padding: 0 4px;
  box-sizing: border-box;
}
.rank-col {
  width: 28px;
  display: flex;
  align-items: center;
  justify-content: center;
}
.rank-num {
  color: var(--c-p48);
  font-size: 11px;
  font-family: monospace;
}
.item-body {
  display: flex;
  flex-direction: column;
  flex: 1;
  padding: 0 4px;
}
.item-top-row {
  display: flex;
  flex-direction: row;
  align-items: center;
}
.item-name {
  color: var(--c-p72);
  font-size: 13px;
  margin-right: 8px;
}
.item-store {
  color: var(--c-p24);
  font-size: 10px;
}
.item-metrics {
  display: flex;
  flex-direction: row;
}
.item-gmv {
  color: var(--c-primary);
  font-size: 11px;
  font-family: monospace;
  margin-right: 8px;
}
.item-avg {
  color: var(--c-p48);
  font-size: 10px;
  font-family: monospace;
}
.marker-col {
  width: 14px;
  display: flex;
  align-items: center;
  justify-content: center;
}
.item-arrow {
  color: var(--c-primary);
  font-size: 12px;
}

.hint-line {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 40px;
}
.hint-text {
  color: var(--c-p24);
  font-size: 10px;
}
</style>
