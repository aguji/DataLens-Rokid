<script def>
{
  "navigationBarTitleText": "订单查询"
}
</script>

<script setup>
import wx from 'wx'
import { fetchOrderFilters, fetchOrders } from '../../utils/api.js'
import { formatYuan, truncate } from '../../utils/format.js'

function isMockMode() {
  return typeof globalThis !== 'undefined' && globalThis.__USING_MOCK === true
}

export default {
  data: {
    phase: 'loading',
    errorMsg: '',
    // filter state
    pageMode: 'filter',
    filterIdx: 0,
    filterFields: [
      { key: 'month', label: '月份', value: '', options: ['全部'] },
      { key: 'transaction_type', label: '类型', value: 'SALE', options: ['SALE', 'REFUND', 'ALL'] },
    ],
    // list state
    orders: [],
    selectedIdx: 0,
    boundaryHint: '',
    isMock: false,
  },

  onLoad() {
    this.loadFilters()
  },

  async loadFilters() {
    this.setData({ phase: 'loading', errorMsg: '' })
    try {
      const res = await fetchOrderFilters()
      const f = res.data || {}
      const months = ['全部'].concat(f.months || [])
      const txTypes = ['SALE', 'REFUND', 'ALL']

      this.setData({
        phase: 'loaded',
        pageMode: 'filter',
        filterFields: [
          { key: 'month', label: '月份', value: '全部', options: months },
          { key: 'transaction_type', label: '类型', value: 'SALE', options: txTypes },
        ],
        filterIdx: 0,
        orders: [],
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

  async loadOrders() {
    const ff = this.data.filterFields
    const month = ff[0].value === '全部' ? '' : ff[0].value
    const txType = ff[1].value

    this.setData({ phase: 'loading', errorMsg: '' })
    try {
      const res = await fetchOrders({
        month: month,
        transaction_type: txType,
        page: 1,
        page_size: 50,
      })
      const rows = (res.data && res.data.rows) || []
      const orders = rows.map(function(r) {
        return {
          id: r.id,
          tx_type: r.transaction_type,
          order_no: truncate(r.order_no, 14),
          store: truncate(r.store_name, 8),
          amount: formatYuan(r.amount),
        }
      })
      this.setData({
        phase: 'loaded',
        pageMode: 'list',
        orders,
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
      if (code === 'Enter') {
        if (this.data.pageMode === 'filter') {
          this.loadFilters()
        } else {
          this.loadOrders()
        }
      }
      return
    }

    if (phase !== 'loaded') return

    const mode = this.data.pageMode

    if (mode === 'filter') {
      this.handleFilterKey(code)
    } else {
      this.handleListKey(code)
    }
  },

  onKeyUp(event) {
    // 页面接管全部按键的默认行为：
    // ArrowUp/Down 移动选中项、Enter 切换值/跳详情、Backspace 确认/回筛选
    const code = event.code
    const phase = this.data.phase
    if (phase !== 'loaded' && phase !== 'error') return
    if (code === 'ArrowUp' || code === 'ArrowDown' || code === 'Enter' || code === 'Backspace') {
      event.preventDefault()
    }
  },

  handleFilterKey(code) {
    const fields = this.data.filterFields
    const idx = this.data.filterIdx

    if (code === 'ArrowUp') {
      const newIdx = Math.max(0, idx - 1)
      this.setData({
        filterIdx: newIdx,
        boundaryHint: newIdx === 0 ? '已是第一项' : '',
      })
    } else if (code === 'ArrowDown') {
      const maxIdx = fields.length - 1
      const newIdx = Math.min(maxIdx, idx + 1)
      this.setData({
        filterIdx: newIdx,
        boundaryHint: newIdx === maxIdx ? '已是最后一项' : '',
      })
    } else if (code === 'Enter') {
      // 循环切换当前字段的可选值
      const field = fields[idx]
      const options = field.options
      const currentVal = field.value
      let valIdx = options.indexOf(currentVal)
      if (valIdx < 0) valIdx = 0
      const nextValIdx = (valIdx + 1) % options.length
      const newVal = options[nextValIdx]

      const newFields = fields.slice()
      newFields[idx] = {
        key: field.key,
        label: field.label,
        value: newVal,
        options: options,
      }
      this.setData({
        filterFields: newFields,
        boundaryHint: field.label + ': ' + newVal,
      })
    } else if (code === 'Backspace') {
      // 筛选态 Backspace → 确认筛选，触发 fetch
      this.loadOrders()
    }
  },

  handleListKey(code) {
    const orders = this.data.orders
    const maxIdx = orders.length - 1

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
      const order = orders[this.data.selectedIdx]
      if (order) {
        wx.navigateTo({
          url: '/pages/order-detail/order-detail?tx_type=' + order.tx_type + '&id=' + order.id,
        })
      }
    } else if (code === 'Backspace') {
      // 列表态 Backspace → 返回筛选态（不 navigateBack）
      this.setData({
        pageMode: 'filter',
        boundaryHint: '',
      })
    }
  },

  onRetry() {
    if (this.data.pageMode === 'filter') {
      this.loadFilters()
    } else {
      this.loadOrders()
    }
  },
}
</script>

<page>
  <view class="page-root">
    <view class="status-line" ink:if="{{phase === 'loading'}}">
      <text class="status-text">正在获取数据…</text>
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
        <view class="header-left">
          <text ink:if="{{isMock}}" class="mock-tag">演示</text>
          <text class="title-label">订单查询</text>
        </view>
        <text class="back-hint">双击返回</text>
      </view>

      <!-- filter mode -->
      <view ink:if="{{pageMode === 'filter'}}" class="filter-view">
        <view class="filter-list">
          <view class="filter-item" ink:for="{{filterFields}}" ink:key="key">
            <view class="filter-marker">
              <text ink:if="{{filterIdx === index}}" class="filter-arrow">▶</text>
            </view>
            <text class="filter-label">{{item.label}}</text>
            <text class="filter-value">{{item.value}}</text>
          </view>
        </view>
        <view class="filter-tip">
          <text class="filter-tip-text">Enter切换值 双击确认筛选</text>
        </view>
      </view>

      <!-- list mode -->
      <view ink:if="{{pageMode === 'list'}}" class="list-view">
        <scroll-view class="list-scroll" scroll-y="true" scroll-into-view="item-{{selectedIdx}}">
          <view ink:if="{{orders.length === 0}}" class="empty-inline">
            <text class="empty-text">暂无订单</text>
          </view>
          <view class="list-item" ink:for="{{orders}}" ink:key="id" id="item-{{index}}">
            <view class="marker-col">
              <text ink:if="{{selectedIdx === index}}" class="item-arrow">▶</text>
            </view>
            <view class="item-body">
              <text class="item-orderno">{{item.order_no}}</text>
              <view class="item-meta">
                <text class="item-store">{{item.store}}</text>
                <text class="item-amount">{{item.amount}}</text>
              </view>
            </view>
          </view>
        </scroll-view>
      </view>

      <view class="hint-line">
        <text class="hint-text">{{boundaryHint || (pageMode === 'filter' ? '▲▼选择 Enter切换值' : '▲▼选择 Enter详情 双击返回筛选')}}</text>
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

/* filter view 260px */
.filter-view {
  height: 260px;
  display: flex;
  flex-direction: column;
}
.filter-list {
  display: flex;
  flex-direction: column;
  flex: 1;
  padding: 8px 0;
}
.filter-item {
  display: flex;
  flex-direction: row;
  align-items: center;
  height: 40px;
  padding: 0 4px;
}
.filter-marker {
  width: 14px;
  display: flex;
  align-items: center;
  justify-content: center;
}
.filter-arrow {
  color: var(--c-primary);
  font-size: 12px;
}
.filter-label {
  color: var(--c-p72);
  font-size: 14px;
  width: 48px;
}
.filter-value {
  color: var(--c-primary);
  font-size: 14px;
  font-family: monospace;
  margin-left: 12px;
}
.filter-tip {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 28px;
}
.filter-tip-text {
  color: var(--c-p24);
  font-size: 10px;
}

/* list view */
.list-view {
  height: 260px;
}
.list-scroll {
  height: 260px;
}
.empty-inline {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 60px;
}
.empty-text {
  color: var(--c-p48);
  font-size: 14px;
}
.list-item {
  display: flex;
  flex-direction: row;
  align-items: center;
  height: 36px;
  padding: 0 4px;
  box-sizing: border-box;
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
.item-body {
  display: flex;
  flex-direction: column;
  flex: 1;
  padding: 0 4px;
}
.item-orderno {
  color: var(--c-p72);
  font-size: 12px;
  font-family: monospace;
}
.item-meta {
  display: flex;
  flex-direction: row;
}
.item-store {
  color: var(--c-p48);
  font-size: 10px;
  margin-right: 8px;
}
.item-amount {
  color: var(--c-primary);
  font-size: 11px;
  font-family: monospace;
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
