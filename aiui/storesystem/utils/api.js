import { API_BASE } from './config.js'
import {
  mockDashboardSummary,
  mockDashboardMonthly,
  mockBusinessSummary,
  mockBusinessAlerts,
  mockStoresRank,
  mockStoreTrend,
  mockEmployeesRank,
  mockEmployeeTrend,
  mockOrderFilters,
  mockOrders,
  mockOrderDetail,
} from './mock.js'

const TIMEOUT_MS = 8000

// 标记当前是否在使用模拟数据（页面据此显示「演示」标记）
globalThis.__USING_MOCK = false

// 判断是否有配置远程 API 地址
function hasRemoteApi() {
  return typeof API_BASE === 'string' && API_BASE.length > 0
}

/**
 * 统一 fetch 封装：超时 + 错误处理
 * 返回 { data, meta } 或抛出 Error（含 message）
 */
async function apiGet(path, params = {}) {
  // 构造 URL（API_BASE 非空时才有意义）
  let fullUrl = API_BASE + path
  if (params && typeof params === 'object') {
    const parts = []
    for (const key in params) {
      const v = params[key]
      if (v !== undefined && v !== null && v !== '') {
        parts.push(key + '=' + encodeURIComponent(String(v)))
      }
    }
    if (parts.length > 0) {
      fullUrl += '?' + parts.join('&')
    }
  }

  const controller = new AbortController()
  const timer = setTimeout(function() { controller.abort() }, TIMEOUT_MS)
  try {
    const res = await fetch(fullUrl, { signal: controller.signal })
    const json = await res.json()
    if (!res.ok) {
      var msg = (json && (json.error || json.message)) || ('请求失败: ' + res.status)
      throw new Error(msg)
    }
    // 远程 API 成功，关闭演示标记
    globalThis.__USING_MOCK = false
    return json
  } catch (err) {
    if (err && err.name === 'AbortError') {
      throw new Error('请求超时（8s），请检查网络或服务器状态')
    }
    if (err && err.message) throw err
    throw new Error('网络请求失败')
  } finally {
    clearTimeout(timer)
  }
}

/**
 * 带模拟数据 fallback 的 API 调用
 * - API_BASE 为空（未配置远程地址）→ 直接使用 mock 数据
 * - API_BASE 非空 → 先尝试远程 fetch，失败时 fallback 到 mock 数据
 */
async function apiGetWithMock(path, params, mockFn) {
  // 没有配置远程地址，直接用 mock
  if (!hasRemoteApi()) {
    globalThis.__USING_MOCK = true
    var mockResult = typeof mockFn === 'function' ? mockFn(params) : mockFn
    if (mockResult && mockResult.meta) {
      mockResult.meta.mock = true
    }
    return mockResult
  }

  // 有远程地址，先尝试 fetch
  try {
    return await apiGet(path, params)
  } catch (err) {
    // 远程不可达，fallback 到模拟数据
    globalThis.__USING_MOCK = true
    var mockResult = typeof mockFn === 'function' ? mockFn(params) : mockFn
    if (mockResult && mockResult.meta) {
      mockResult.meta.mock = true
    }
    return mockResult
  }
}

// ---- Dashboard ----

export async function fetchDashboardSummary(month) {
  return apiGetWithMock('/api/v2/dashboard/summary', { month: month || '' }, mockDashboardSummary)
}

export async function fetchDashboardMonthly() {
  return apiGetWithMock('/api/v2/dashboard/monthly', {}, mockDashboardMonthly)
}

// ---- Business ----

export async function fetchBusinessSummary(month) {
  return apiGetWithMock('/api/v2/business/summary', { month: month || '' }, mockBusinessSummary)
}

export async function fetchBusinessAlerts(month) {
  return apiGetWithMock('/api/v2/business/alerts', { month: month || '' }, mockBusinessAlerts)
}

export async function fetchBusinessStoreStructure(month, limit) {
  return apiGet('/api/v2/business/store-structure', { month: month || '', limit: limit || 20 })
}

export async function fetchBusinessEmployeeStructure(month, limit) {
  return apiGet('/api/v2/business/employee-structure', { month: month || '', limit: limit || 20 })
}

// ---- Stores ----

export async function fetchStoresRank(month, limit) {
  return apiGetWithMock('/api/v2/stores/rank', { month: month || '', limit: limit || 15 }, mockStoresRank)
}

export async function fetchStoreTrend(storeId) {
  return apiGetWithMock('/api/v2/stores/trend', { store_id: storeId || '' }, function() {
    return mockStoreTrend(storeId)
  })
}

// ---- Employees ----

export async function fetchEmployeesRank(month, limit) {
  return apiGetWithMock('/api/v2/employees/rank', { month: month || '', limit: limit || 15 }, mockEmployeesRank)
}

export async function fetchEmployeeTrend(employeeId) {
  return apiGetWithMock('/api/v2/employees/trend', { employee_id: employeeId || '' }, function() {
    return mockEmployeeTrend(employeeId)
  })
}

// ---- Orders ----

export async function fetchOrderFilters() {
  return apiGetWithMock('/api/v2/orders/filters', {}, mockOrderFilters)
}

export async function fetchOrders(params) {
  var p = params || {}
  return apiGetWithMock('/api/v2/orders', {
    page: p.page || 1,
    page_size: p.page_size || 50,
    transaction_type: p.transaction_type || 'SALE',
    month: p.month || '',
    store_id: p.store_id || '',
    employee_id: p.employee_id || '',
    keyword: p.keyword || '',
    order_status: p.order_status || '',
    category: p.category || '',
  }, function() {
    return mockOrders(p)
  })
}

export async function fetchOrderDetail(transactionType, id) {
  return apiGetWithMock('/api/v2/orders/' + transactionType + '/' + id, {}, function() {
    return mockOrderDetail(transactionType, id)
  })
}
