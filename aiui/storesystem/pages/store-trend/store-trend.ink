<script def>
{
  "navigationBarTitleText": "门店趋势"
}
</script>

<script setup>
import wx from 'wx'
import { fetchStoreTrend } from '../../utils/api.js'
import { formatYuan, formatInt } from '../../utils/format.js'

function isMockMode() {
  return typeof globalThis !== 'undefined' && globalThis.__USING_MOCK === true
}

export default {
  data: {
    phase: 'loading',
    errorMsg: '',
    storeId: '',
    trendData: [],
    latestMonth: '',
    latestGmv: '--',
    latestOrders: '--',
    boundaryHint: '',
    isMock: false,
  },

  onLoad(query) {
    this.setData({ storeId: query.store_id || '' })
    this.loadData()
  },

  async loadData() {
    this.setData({ phase: 'loading', errorMsg: '' })
    try {
      const res = await fetchStoreTrend(this.data.storeId)
      const rows = res.data || []
      const latest = rows.length > 0 ? rows[rows.length - 1] : null
      this.setData({
        phase: rows.length > 0 ? 'loaded' : 'empty',
        trendData: rows,
        latestMonth: latest ? latest.month : '',
        latestGmv: latest ? formatYuan(latest.gmv) : '--',
        latestOrders: latest ? formatInt(latest.order_count) : '--',
        isMock: isMockMode(),
      }, function() {
        // 数据返回后画布可能刚渲染，需要重新绘制
        if (this.data.phase === 'loaded') {
          this.drawTrend()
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
    if (this.data.phase === 'loaded') {
      this.drawTrend()
    }
  },

  drawTrend() {
    const ctx = wx.createCanvasContext('trend-canvas')
    if (!ctx) return

    const rows = this.data.trendData
    if (rows.length === 0) return

    const w = 448
    const h = 200
    const padX = 28
    const padTop = 16
    const padBottom = 24
    const plotW = w - padX * 2
    const plotH = h - padTop - padBottom

    ctx.clearRect(0, 0, w, h)

    // 求 max gmv 和 max order_count
    var maxGmv = 0
    var maxOrders = 0
    for (var i = 0; i < rows.length; i++) {
      var g = Number(rows[i].gmv) || 0
      var o = Number(rows[i].order_count) || 0
      if (g > maxGmv) maxGmv = g
      if (o > maxOrders) maxOrders = o
    }
    if (maxGmv === 0) maxGmv = 1
    if (maxOrders === 0) maxOrders = 1

    var stepX = rows.length > 1 ? plotW / (rows.length - 1) : 0

    // ---- 网格线 ----
    ctx.strokeStyle = 'rgba(64,255,94,0.12)'
    ctx.lineWidth = 1
    for (var i = 0; i <= 4; i++) {
      var gy = padTop + (plotH / 4) * i
      ctx.beginPath()
      ctx.moveTo(padX, gy)
      ctx.lineTo(padX + plotW, gy)
      ctx.stroke()
    }

    // ---- 左 Y 轴标签（GMV 万）----
    ctx.fillStyle = 'rgba(64,255,94,0.48)'
    ctx.font = '9px monospace'
    for (var i = 0; i <= 2; i++) {
      var ly = padTop + (plotH / 2) * i
      var lv = maxGmv * (1 - i / 2)
      var lw = lv / 10000
      ctx.fillText(lw.toFixed(0) + 'w', 2, ly + 3)
    }

    // ---- 右 Y 轴标签（订单数）----
    for (var i = 0; i <= 2; i++) {
      var ry = padTop + (plotH / 2) * i
      var rv = Math.round(maxOrders * (1 - i / 2))
      ctx.fillText(String(rv), w - 22, ry + 3)
    }

    // ---- X 轴标签（月份）----
    ctx.fillStyle = 'rgba(64,255,94,0.48)'
    ctx.font = '9px monospace'
    for (var i = 0; i < rows.length; i++) {
      var xx = padX + stepX * i
      var label = rows[i].month ? String(rows[i].month).substring(5) : ''
      ctx.fillText(label, xx - 10, h - 6)
    }

    // ---- GMV 面积填充 ----
    ctx.fillStyle = 'rgba(64,255,94,0.12)'
    ctx.beginPath()
    ctx.moveTo(padX, padTop + plotH)
    for (var i = 0; i < rows.length; i++) {
      var x = padX + stepX * i
      var v = Number(rows[i].gmv) || 0
      var y = padTop + plotH - (v / maxGmv) * plotH
      ctx.lineTo(x, y)
    }
    ctx.lineTo(padX + stepX * (rows.length - 1), padTop + plotH)
    ctx.closePath()
    ctx.fill()

    // ---- GMV 折线（实线 72%）----
    ctx.strokeStyle = 'rgba(64,255,94,0.72)'
    ctx.lineWidth = 2
    ctx.beginPath()
    for (var i = 0; i < rows.length; i++) {
      var x = padX + stepX * i
      var v = Number(rows[i].gmv) || 0
      var y = padTop + plotH - (v / maxGmv) * plotH
      if (i === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    }
    ctx.stroke()

    // ---- GMV 数据点 ----
    ctx.fillStyle = '#40ff5e'
    for (var i = 0; i < rows.length; i++) {
      var x = padX + stepX * i
      var v = Number(rows[i].gmv) || 0
      var y = padTop + plotH - (v / maxGmv) * plotH
      ctx.beginPath()
      ctx.arc(x, y, 2, 0, 6.2832)
      ctx.fill()
    }

    // ---- 订单数折线（虚线 48%）----
    ctx.strokeStyle = 'rgba(64,255,94,0.48)'
    ctx.lineWidth = 1.5
    ctx.setLineDash([4, 3])
    ctx.beginPath()
    for (var i = 0; i < rows.length; i++) {
      var x = padX + stepX * i
      var v = Number(rows[i].order_count) || 0
      var y = padTop + plotH - (v / maxOrders) * plotH
      if (i === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    }
    ctx.stroke()
    ctx.setLineDash([])

    // ---- 图例 ----
    ctx.fillStyle = 'rgba(64,255,94,0.72)'
    ctx.font = '9px monospace'
    ctx.fillText('GMV', padX + 4, padTop - 2)
    ctx.fillStyle = 'rgba(64,255,94,0.48)'
    ctx.fillText('订单', padX + 40, padTop - 2)

    ctx.flush()
  },

  onKeyDown(event) {
    const code = event.code
    const phase = this.data.phase

    if (phase === 'error') {
      if (code === 'Enter') this.loadData()
      return
    }

    if (phase === 'empty') return
    // Backspace 不拦截，走默认 navigateBack
    // ArrowUp/ArrowDown 由 scroll-view 默认滚动处理
  },

  onKeyUp(event) {
    // error 态 Enter 重试需阻止默认行为，避免与运行时激活冲突
    if (this.data.phase === 'error' && event.code === 'Enter') {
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
      <text class="status-text">正在获取趋势数据…</text>
    </view>

    <view class="error-box" ink:if="{{phase === 'error'}}">
      <text class="error-title">数据获取失败</text>
      <text class="error-msg">{{errorMsg}}</text>
      <view class="retry-btn" bindtap="onRetry">
        <text class="retry-label">重试</text>
      </view>
    </view>

    <view class="empty-box" ink:if="{{phase === 'empty'}}">
      <text class="empty-text">暂无趋势数据</text>
    </view>

    <view ink:if="{{phase === 'loaded'}}" class="content">
      <view class="header">
        <view class="header-left">
          <text ink:if="{{isMock}}" class="mock-tag">演示</text>
          <text class="title-label">门店趋势</text>
        </view>
        <text class="back-hint">双击返回</text>
      </view>

      <scroll-view class="content-scroll" scroll-y="true">
        <view class="latest-box">
          <text class="latest-month">{{latestMonth}}</text>
          <text class="latest-gmv">{{latestGmv}}</text>
          <text class="latest-orders">{{latestOrders}}单</text>
        </view>
        <canvas id="trend-canvas" class="trend-canvas" width="448" height="200"></canvas>
      </scroll-view>

      <view class="hint-line">
        <text class="hint-text">双击返回</text>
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

.content-scroll {
  height: 260px;
}

.latest-box {
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
  padding: 4px 0 8px 0;
}
.latest-month {
  color: var(--c-p48);
  font-size: 11px;
  font-family: monospace;
}
.latest-gmv {
  color: var(--c-primary);
  font-size: 16px;
  font-weight: 500;
  font-family: monospace;
}
.latest-orders {
  color: var(--c-p48);
  font-size: 11px;
  font-family: monospace;
}

.trend-canvas {
  width: 448px;
  height: 200px;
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
