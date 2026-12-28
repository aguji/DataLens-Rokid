<script def>
{
  "navigationBarTitleText": "经营告警"
}
</script>

<script setup>
import { fetchBusinessAlerts } from '../../utils/api.js'
import { formatPct } from '../../utils/format.js'

function isMockMode() {
  return typeof globalThis !== 'undefined' && globalThis.__USING_MOCK === true
}

export default {
  data: {
    phase: 'loading',
    errorMsg: '',
    alerts: [],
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
      const res = await fetchBusinessAlerts()
      const alerts = res.data || []
      this.setData({
        phase: alerts.length > 0 ? 'loaded' : 'empty',
        alerts,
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

    const maxIdx = this.data.alerts.length - 1

    if (code === 'ArrowUp') {
      const idx = Math.max(0, this.data.selectedIdx - 1)
      this.setData({
        selectedIdx: idx,
        boundaryHint: idx === 0 ? '已是第一条' : '',
      })
    } else if (code === 'ArrowDown') {
      const idx = Math.min(maxIdx, this.data.selectedIdx + 1)
      this.setData({
        selectedIdx: idx,
        boundaryHint: idx === maxIdx ? '已是最后一条' : '',
      })
    }
    // Backspace 不拦截，走默认 navigateBack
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
    <!-- loading -->
    <view class="status-line" ink:if="{{phase === 'loading'}}">
      <text class="status-text">正在获取告警数据…</text>
    </view>

    <!-- error -->
    <view class="error-box" ink:if="{{phase === 'error'}}">
      <text class="error-title">数据获取失败</text>
      <text class="error-msg">{{errorMsg}}</text>
      <view class="retry-btn" bindtap="onRetry">
        <text class="retry-label">重试</text>
      </view>
    </view>

    <!-- empty -->
    <view class="empty-box" ink:if="{{phase === 'empty'}}">
      <text class="empty-text">暂无告警</text>
      <text class="empty-hint">当前经营状况正常</text>
    </view>

    <!-- loaded -->
    <view ink:if="{{phase === 'loaded'}}" class="content">
      <!-- header -->
      <view class="header">
        <view class="header-left">
          <text ink:if="{{isMock}}" class="mock-tag">演示</text>
          <text class="title-label">经营告警</text>
        </view>
        <text class="back-hint">双击返回</text>
      </view>

      <!-- alert list scroll -->
      <scroll-view class="alert-scroll" scroll-y="true">
        <view class="alert-item" ink:for="{{alerts}}" ink:key="alert_type">
          <view class="alert-marker">
            <text ink:if="{{selectedIdx === index}}" class="alert-arrow">▶</text>
          </view>
          <view class="alert-body">
            <view class="alert-top-row">
              <text class="alert-icon">▲</text>
              <text class="alert-target">{{item.target_name}}</text>
            </view>
            <text class="alert-msg">{{item.message}}</text>
            <view class="alert-metric-row">
              <text class="alert-metric">当前 {{item.metric_value}}%</text>
              <text class="alert-threshold">阈值 {{item.threshold}}%</text>
            </view>
          </view>
        </view>
      </scroll-view>

      <!-- hint -->
      <view class="hint-line">
        <text class="hint-text">{{boundaryHint || '▲▼选择 双击返回'}}</text>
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

/* loading */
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

/* error */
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

/* empty */
.empty-box {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  flex: 1;
}
.empty-text {
  color: var(--c-p48);
  font-size: 16px;
  margin-bottom: 4px;
}
.empty-hint {
  color: var(--c-p24);
  font-size: 12px;
}

/* content */
.content {
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 328px;
}

/* header 28px */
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
.back-hint {
  color: var(--c-p24);
  font-size: 10px;
}

/* alert scroll 260px */
.alert-scroll {
  height: 260px;
}
.alert-item {
  display: flex;
  flex-direction: row;
  align-items: stretch;
  min-height: 48px;
  padding: 4px 0;
  border: 1px solid var(--c-p24);
}
.alert-marker {
  width: 14px;
  display: flex;
  align-items: center;
  justify-content: center;
}
.alert-arrow {
  color: var(--c-primary);
  font-size: 12px;
}
.alert-body {
  display: flex;
  flex-direction: column;
  flex: 1;
  padding-left: 4px;
}
.alert-top-row {
  display: flex;
  flex-direction: row;
  align-items: center;
}
.alert-icon {
  color: var(--c-primary);
  font-size: 10px;
  margin-right: 4px;
}
.alert-target {
  color: var(--c-p72);
  font-size: 13px;
  font-weight: 500;
}
.alert-msg {
  color: var(--c-p48);
  font-size: 12px;
  margin-top: 2px;
}
.alert-metric-row {
  display: flex;
  flex-direction: row;
  margin-top: 2px;
}
.alert-metric {
  color: var(--c-p72);
  font-size: 11px;
  font-family: monospace;
  margin-right: 12px;
}
.alert-threshold {
  color: var(--c-p24);
  font-size: 11px;
  font-family: monospace;
}

/* hint 40px */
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
