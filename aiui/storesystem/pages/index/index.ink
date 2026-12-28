<script def>
{
  "navigationBarTitleText": "门店经营概览"
}
</script>

<script setup>
import wx from 'wx'
import { fetchDashboardSummary, fetchBusinessSummary, fetchDashboardMonthly } from '../../utils/api.js'
import { formatYuan, formatInt } from '../../utils/format.js'

function isMockMode() {
  return typeof globalThis !== 'undefined' && globalThis.__USING_MOCK === true
}

const MENU_ITEMS = [
  { key: 'alerts', label: '经营告警', url: '/pages/alerts/alerts' },
  { key: 'stores', label: '门店排行', url: '/pages/stores/stores' },
  { key: 'employees', label: '员工排行', url: '/pages/employees/employees' },
  { key: 'orders', label: '订单查询', url: '/pages/orders/orders' },
]

export default {
  data: {
    phase: 'loading',
    errorMsg: '',
    month: '',
    netGmv: '--',
    healthStatus: '正常',
    hasAlerts: false,
    isMock: false,
    metrics: [
      { label: 'GMV', value: '--' },
      { label: '退款', value: '--' },
      { label: '净额', value: '--' },
      { label: '订单', value: '--' },
    ],
    menuItems: MENU_ITEMS,
    selectedIdx: 0,
    boundaryHint: '',
    monthlyData: [],
  },

  onShow() {
    this.loadData()
  },

  async loadData() {
    this.setData({ phase: 'loading', errorMsg: '' })
    try {
      var results = await Promise.all([
        fetchDashboardSummary(),
        fetchBusinessSummary(),
        fetchDashboardMonthly(),
      ])
      var dashRes = results[0]
      var bizRes = results[1]
      var monthlyRes = results[2]
      var d = dashRes.data || {}
      var b = bizRes.data || {}
      var riskTags = b.risk_tags || []
      var hasAlerts = riskTags.length > 0
      var monthlyRows = monthlyRes.data || []

      this.setData({
        phase: 'loaded',
        month: d.data_month || '',
        netGmv: formatYuan(d.net_gmv),
        healthStatus: hasAlerts ? '告警' : '正常',
        hasAlerts: hasAlerts,
        isMock: isMockMode(),
        metrics: [
          { label: 'GMV', value: formatYuan(d.total_gmv) },
          { label: '退款', value: formatYuan(d.refund_amount) },
          { label: '净额', value: formatYuan(d.net_gmv) },
          { label: '订单', value: formatInt(d.order_count) },
        ],
        monthlyData: monthlyRows,
        selectedIdx: 0,
        boundaryHint: '',
      }, function() {
        if (this.data.phase === 'loaded' && this.data.monthlyData.length > 0) {
          this.drawMonthlyTrend()
        }
      }.bind(this))
    } catch (err) {
      this.setData({
        phase: 'error',
        errorMsg: err.message || '数据获取失败',
      })
    }
  },

  onReady() {
    if (this.data.phase === 'loaded' && this.data.monthlyData.length > 0) {
      this.drawMonthlyTrend()
    }
  },

  drawMonthlyTrend() {
    var ctx = wx.createCanvasContext('monthly-canvas')
    if (!ctx) return

    var rows = this.data.monthlyData
    if (rows.length === 0) return

    var w = 448
    var h = 96
    var padX = 28
    var padTop = 12
    var padBottom = 16
    var plotW = w - padX * 2
    var plotH = h - padTop - padBottom

    ctx.clearRect(0, 0, w, h)

    // 求 max sales（三条线共享 Y 轴，用最大值做比例）
    var maxVal = 0
    for (var i = 0; i < rows.length; i++) {
      var s = Number(rows[i].sales) || 0
      var r = Number(rows[i].refund) || 0
      var n = Number(rows[i].net) || 0
      if (s > maxVal) maxVal = s
      if (r > maxVal) maxVal = r
      if (n > maxVal) maxVal = n
    }
    if (maxVal === 0) maxVal = 1

    var stepX = rows.length > 1 ? plotW / (rows.length - 1) : 0

    // ---- 网格线 ----
    ctx.strokeStyle = 'rgba(64,255,94,0.12)'
    ctx.lineWidth = 1
    for (var i = 0; i <= 2; i++) {
      var gy = padTop + (plotH / 2) * i
      ctx.beginPath()
      ctx.moveTo(padX, gy)
      ctx.lineTo(padX + plotW, gy)
      ctx.stroke()
    }

    // ---- Y 轴标签（万）----
    ctx.fillStyle = 'rgba(64,255,94,0.48)'
    ctx.font = '8px monospace'
    for (var i = 0; i <= 2; i++) {
      var ly = padTop + (plotH / 2) * i
      var lv = maxVal * (1 - i / 2)
      ctx.fillText((lv / 10000).toFixed(0) + 'w', 2, ly + 3)
    }

    // ---- X 轴标签（月份）----
    ctx.fillStyle = 'rgba(64,255,94,0.48)'
    ctx.font = '8px monospace'
    for (var i = 0; i < rows.length; i++) {
      var xx = padX + stepX * i
      var label = rows[i].month ? String(rows[i].month).substring(5) : ''
      ctx.fillText(label, xx - 8, h - 2)
    }

    // ---- 销售流水面积填充（12% 透明）----
    ctx.fillStyle = 'rgba(64,255,94,0.06)'
    ctx.beginPath()
    ctx.moveTo(padX, padTop + plotH)
    for (var i = 0; i < rows.length; i++) {
      var x = padX + stepX * i
      var v = Number(rows[i].sales) || 0
      var y = padTop + plotH - (v / maxVal) * plotH
      ctx.lineTo(x, y)
    }
    ctx.lineTo(padX + stepX * (rows.length - 1), padTop + plotH)
    ctx.closePath()
    ctx.fill()

    // ---- 销售流水折线（72% 实线）----
    ctx.strokeStyle = 'rgba(64,255,94,0.72)'
    ctx.lineWidth = 1.5
    ctx.beginPath()
    for (var i = 0; i < rows.length; i++) {
      var x = padX + stepX * i
      var v = Number(rows[i].sales) || 0
      var y = padTop + plotH - (v / maxVal) * plotH
      if (i === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    }
    ctx.stroke()

    // ---- 退款折线（48% 虚线）----
    ctx.strokeStyle = 'rgba(64,255,94,0.48)'
    ctx.lineWidth = 1
    ctx.setLineDash([3, 2])
    ctx.beginPath()
    for (var i = 0; i < rows.length; i++) {
      var x = padX + stepX * i
      var v = Number(rows[i].refund) || 0
      var y = padTop + plotH - (v / maxVal) * plotH
      if (i === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    }
    ctx.stroke()
    ctx.setLineDash([])

    // ---- 净GMV 折线（100% 实线）----
    ctx.strokeStyle = '#40ff5e'
    ctx.lineWidth = 2
    ctx.beginPath()
    for (var i = 0; i < rows.length; i++) {
      var x = padX + stepX * i
      var v = Number(rows[i].net) || 0
      var y = padTop + plotH - (v / maxVal) * plotH
      if (i === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    }
    ctx.stroke()

    // ---- 净GMV 最新点 ----
    if (rows.length > 0) {
      var lastIdx = rows.length - 1
      var x = padX + stepX * lastIdx
      var v = Number(rows[lastIdx].net) || 0
      var y = padTop + plotH - (v / maxVal) * plotH
      ctx.fillStyle = '#40ff5e'
      ctx.beginPath()
      ctx.arc(x, y, 2.5, 0, 6.2832)
      ctx.fill()
    }

    // ---- 图例 ----
    ctx.fillStyle = 'rgba(64,255,94,0.72)'
    ctx.font = '8px monospace'
    ctx.fillText('销售', padX + 2, padTop - 1)
    ctx.fillStyle = 'rgba(64,255,94,0.48)'
    ctx.fillText('退款', padX + 30, padTop - 1)
    ctx.fillStyle = '#40ff5e'
    ctx.fillText('净额', padX + 58, padTop - 1)

    ctx.flush()
  },

  onKeyDown(event) {
    var code = event.code
    var phase = this.data.phase

    if (phase === 'error') {
      if (code === 'Enter') {
        this.loadData()
      }
      return
    }

    if (phase !== 'loaded') return

    if (code === 'ArrowUp') {
      var idx = Math.max(0, this.data.selectedIdx - 1)
      this.setData({
        selectedIdx: idx,
        boundaryHint: idx === 0 ? '已是第一项' : '',
      })
    } else if (code === 'ArrowDown') {
      var maxIdx = MENU_ITEMS.length - 1
      var idx2 = Math.min(maxIdx, this.data.selectedIdx + 1)
      this.setData({
        selectedIdx: idx2,
        boundaryHint: idx2 === maxIdx ? '已是最后一项' : '',
      })
    } else if (code === 'Enter') {
      var item = MENU_ITEMS[this.data.selectedIdx]
      if (item) {
        wx.navigateTo({ url: item.url })
      }
    }
  },

  onKeyUp(event) {
    var code = event.code
    var phase = this.data.phase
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
      <text class="status-text">正在获取经营数据…</text>
    </view>

    <view class="error-box" ink:if="{{phase === 'error'}}">
      <text class="error-title">数据获取失败</text>
      <text class="error-msg">{{errorMsg}}</text>
      <view class="retry-btn" bindtap="onRetry">
        <text class="retry-label">重试</text>
      </view>
    </view>

    <view ink:if="{{phase === 'loaded'}}" class="content">
      <view class="header">
        <text class="month-text">{{month}}</text>
        <view class="header-right">
          <text ink:if="{{isMock}}" class="mock-tag">演示</text>
          <text class="title-label">经营概览</text>
        </view>
      </view>

      <view class="hero">
        <text class="hero-value">{{netGmv}}</text>
        <view class="hero-bottom">
          <text class="hero-label">净GMV</text>
          <view class="health-badge {{hasAlerts ? 'health-alert' : 'health-ok'}}">
            <text class="health-icon">{{hasAlerts ? '▲' : '●'}}</text>
            <text class="health-text">{{healthStatus}}</text>
          </view>
        </view>
      </view>

      <view class="trend-section">
        <text class="trend-label">月度GMV趋势</text>
        <canvas id="monthly-canvas" class="monthly-canvas" width="448" height="96"></canvas>
      </view>

      <view class="metrics-row">
        <view class="metric-item" ink:for="{{metrics}}" ink:key="label">
          <text class="metric-val">{{item.value}}</text>
          <text class="metric-lbl">{{item.label}}</text>
        </view>
      </view>

      <view class="menu-list">
        <view class="menu-item" ink:for="{{menuItems}}" ink:key="key">
          <view class="menu-marker">
            <text ink:if="{{selectedIdx === index}}" class="menu-arrow">▶</text>
          </view>
          <text class="menu-text">{{item.label}}</text>
          <view ink:if="{{selectedIdx === index}}" class="menu-indicator"></view>
        </view>
      </view>

      <view class="hint-line">
        <text class="hint-text">{{boundaryHint || '▲▼选择 Enter确认'}}</text>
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
  height: 24px;
}
.month-text {
  color: var(--c-p48);
  font-size: 11px;
  font-family: monospace;
}
.title-label {
  color: var(--c-p72);
  font-size: 11px;
  font-weight: 500;
}
.header-right {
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

.hero {
  display: flex;
  flex-direction: column;
  justify-content: center;
  height: 48px;
}
.hero-value {
  color: var(--c-primary);
  font-size: 20px;
  font-weight: 500;
  font-family: monospace;
}
.hero-bottom {
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
}
.hero-label {
  color: var(--c-p48);
  font-size: 10px;
}
.health-badge {
  display: flex;
  flex-direction: row;
  align-items: center;
}
.health-alert {
  border: 1px dashed var(--c-p72);
  border-radius: 2px;
  padding: 1px 4px;
}
.health-icon {
  font-size: 10px;
  margin-right: 2px;
}
.health-ok .health-icon {
  color: var(--c-p48);
}
.health-alert .health-icon {
  color: var(--c-primary);
}
.health-text {
  font-size: 10px;
}
.health-ok .health-text {
  color: var(--c-p48);
}
.health-alert .health-text {
  color: var(--c-primary);
}

.trend-section {
  display: flex;
  flex-direction: column;
  height: 112px;
}
.trend-label {
  color: var(--c-p48);
  font-size: 10px;
  margin-bottom: 2px;
}
.monthly-canvas {
  width: 448px;
  height: 96px;
}

.metrics-row {
  display: flex;
  flex-direction: row;
  align-items: center;
  height: 24px;
}
.metric-item {
  display: flex;
  flex-direction: row;
  align-items: center;
  flex: 1;
}
.metric-val {
  color: var(--c-p72);
  font-size: 11px;
  font-weight: 500;
  font-family: monospace;
  margin-right: 2px;
}
.metric-lbl {
  color: var(--c-p48);
  font-size: 9px;
}

.menu-list {
  display: flex;
  flex-direction: column;
  height: 96px;
  padding: 2px 0;
  box-sizing: border-box;
}
.menu-item {
  display: flex;
  flex-direction: row;
  align-items: center;
  height: 24px;
  padding: 0 4px;
  box-sizing: border-box;
}
.menu-marker {
  width: 12px;
  height: 24px;
  display: flex;
  align-items: center;
  justify-content: center;
}
.menu-arrow {
  color: var(--c-primary);
  font-size: 11px;
}
.menu-text {
  color: var(--c-p72);
  font-size: 13px;
  flex: 1;
}
.menu-indicator {
  width: 6px;
  height: 6px;
  background-color: var(--c-primary);
  border-radius: 50%;
}

.hint-line {
  display: flex;
  align-items: center;
  justify-content: center;
  flex: 1 1 auto;
  min-height: 0;
}
.hint-text {
  color: var(--c-p24);
  font-size: 10px;
}
</style>
