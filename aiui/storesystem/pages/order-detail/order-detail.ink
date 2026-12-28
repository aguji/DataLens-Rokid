<script def>
{
  "navigationBarTitleText": "订单详情"
}
</script>

<script setup>
import { fetchOrderDetail } from '../../utils/api.js'
import { formatYuan, formatInt, truncate } from '../../utils/format.js'

function isMockMode() {
  return typeof globalThis !== 'undefined' && globalThis.__USING_MOCK === true
}

export default {
  data: {
    phase: 'loading',
    errorMsg: '',
    txType: '',
    orderId: '',
    fields: [],
    isMock: false,
  },

  onLoad(query) {
    const txType = query.tx_type || 'SALE'
    const orderId = query.id || ''
    this.setData({ txType, orderId })
    this.loadData()
  },

  async loadData() {
    if (!this.data.orderId) {
      this.setData({ phase: 'error', errorMsg: '缺少订单ID参数' })
      return
    }
    this.setData({ phase: 'loading', errorMsg: '' })
    try {
      const res = await fetchOrderDetail(this.data.txType, this.data.orderId)
      const d = res.data || {}
      const fields = this.buildFields(d)
      this.setData({
        phase: fields.length > 0 ? 'loaded' : 'empty',
        fields,
        isMock: isMockMode(),
      })
    } catch (err) {
      this.setData({
        phase: 'error',
        errorMsg: err.message || '数据获取失败',
      })
    }
  },

  buildFields(d) {
    const rows = []
    const addRow = function(label, value) {
      if (value !== null && value !== undefined && value !== '') {
        rows.push({ label: label, value: String(value) })
      }
    }
    addRow('交易类型', d.transaction_type === 'SALE' ? '销售' : (d.transaction_type === 'REFUND' ? '退款' : d.transaction_type))
    addRow('门店', d.store_name)
    addRow('员工', d.employee_name)
    addRow('订单号', d.order_no)
    addRow('SA单号', d.sa_order_no)
    addRow('OD单号', d.od_order_no)
    addRow('平台单号', d.platform_order_no)
    addRow('商品名称', d.product_name)
    addRow('SKU', d.product_sku)
    addRow('分类', d.category)
    addRow('数量', formatInt(d.quantity))
    addRow('金额', formatYuan(d.amount))
    addRow('状态', d.order_status)
    addRow('订单来源', d.order_source)
    addRow('交易时间', d.transaction_time ? String(d.transaction_time).replace('T', ' ').substring(0, 19) : '')
    addRow('月份', d.month)
    addRow('批次ID', d.batch_id)
    return rows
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
      <text class="status-text">正在获取订单详情…</text>
    </view>

    <view class="error-box" ink:if="{{phase === 'error'}}">
      <text class="error-title">数据获取失败</text>
      <text class="error-msg">{{errorMsg}}</text>
      <view class="retry-btn" bindtap="onRetry">
        <text class="retry-label">重试</text>
      </view>
    </view>

    <view class="empty-box" ink:if="{{phase === 'empty'}}">
      <text class="empty-text">订单不存在</text>
    </view>

    <view ink:if="{{phase === 'loaded'}}" class="content">
      <view class="header">
        <view class="header-left">
          <text ink:if="{{isMock}}" class="mock-tag">演示</text>
          <text class="title-label">订单详情</text>
        </view>
        <text class="back-hint">双击返回</text>
      </view>

      <scroll-view class="detail-scroll" scroll-y="true">
        <view class="field-row" ink:for="{{fields}}" ink:key="label">
          <text class="field-label">{{item.label}}</text>
          <text class="field-value">{{item.value}}</text>
        </view>
      </scroll-view>

      <view class="hint-line">
        <text class="hint-text">▲▼滚动 双击返回</text>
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

.detail-scroll {
  height: 260px;
}

.field-row {
  display: flex;
  flex-direction: row;
  align-items: flex-start;
  min-height: 28px;
  padding: 4px 0;
}
.field-label {
  color: var(--c-p48);
  font-size: 10px;
  width: 72px;
  flex-shrink: 0;
}
.field-value {
  color: var(--c-p72);
  font-size: 13px;
  font-family: monospace;
  flex: 1;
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
