// 模拟数据模块 — 当远程 Flask API 不可达时的 fallback 数据
// 所有数据为基于真实业务结构生成的模拟值，界面需标注「演示」

const MOCK_MONTH = '2026-12'

// ---- Dashboard Summary ----
const mockDashboardSummary = {
  data: {
    total_gmv: 4589230.50,
    refund_amount: 387456.20,
    net_gmv: 4201774.30,
    order_count: 3256,
    store_count: 8,
    employee_count: 47,
    sku_count: 189,
    sales_line_count: 3256,
    return_line_count: 287,
    data_month: MOCK_MONTH,
    data_latest_time: '2026-12-20T23:45:00',
  },
  meta: { elapsed_ms: 0, sql_source: 'mock', tables: ['mock'] },
}

// ---- Business Summary ----
const mockBusinessSummary = {
  data: {
    month: MOCK_MONTH,
    total_gmv: 4589230.50,
    refund_amount: 387456.20,
    net_gmv: 4201774.30,
    non_mobile_gmv: 735200.00,
    large_appliance_gmv: 320400.00,
    ecosystem_gmv: 185600.00,
    unknown_gmv: 25000.00,
    data_latest_time: '2026-12-20T23:45:00',
    non_mobile_ratio: 16.02,
    large_appliance_ratio: 6.98,
    ecosystem_ratio: 4.05,
    refund_ratio: 8.44,
    unknown_ratio: 0.55,
    risk_tags: ['LOW_NON_MOBILE_RATIO', 'LOW_LARGE_APPLIANCE_RATIO', 'HIGH_REFUND_RATIO'],
    classification_warning: '部分商品分类覆盖不完整',
  },
  meta: { elapsed_ms: 0, sql_source: 'mock', tables: ['mock'] },
}

// ---- Dashboard Monthly (首页月度趋势) ----
const mockDashboardMonthly = {
  data: [
    { month: '2026-07', sales: 3850000, refund: 310000, net: 3540000, order_count: 2890 },
    { month: '2026-08', sales: 4120000, refund: 335000, net: 3785000, order_count: 3015 },
    { month: '2026-09', sales: 4280000, refund: 352000, net: 3928000, order_count: 3102 },
    { month: '2026-10', sales: 4410000, refund: 365000, net: 4045000, order_count: 3180 },
    { month: '2026-11', sales: 4520000, refund: 372000, net: 4148000, order_count: 3220 },
    { month: '2026-12', sales: 4589230, refund: 387456, net: 4201774, order_count: 3256 },
  ],
  meta: { elapsed_ms: 0, sql_source: 'mock', tables: ['mock'] },
}
// ---- Business Alerts ----
const mockBusinessAlerts = {
  data: [
    {
      level: 'high',
      alert_type: 'HIGH_REFUND_RATIO',
      target_type: 'store',
      target_id: 3,
      target_name: '杭州西湖店',
      message: '退款率偏高，建议核查退换货流程',
      metric_value: 12.5,
      threshold: 8,
    },
    {
      level: 'high',
      alert_type: 'LOW_NON_MOBILE_RATIO',
      target_type: 'store',
      target_id: 3,
      target_name: '杭州西湖店',
      message: '非手机类目占比偏低，品类结构单一',
      metric_value: 11.2,
      threshold: 20,
    },
    {
      level: 'medium',
      alert_type: 'LOW_LARGE_APPLIANCE_RATIO',
      target_type: 'store',
      target_id: 5,
      target_name: '宁波天一店',
      message: '大家电占比偏低，建议加强白电推广',
      metric_value: 4.8,
      threshold: 10,
    },
    {
      level: 'medium',
      alert_type: 'HIGH_REFUND_RATIO',
      target_type: 'employee',
      target_id: 12,
      target_name: '张小敏',
      message: '该员工退款率偏高，建议关注销售质量',
      metric_value: 9.8,
      threshold: 8,
    },
    {
      level: 'medium',
      alert_type: 'LOW_NON_MOBILE_RATIO',
      target_type: 'employee',
      target_id: 18,
      target_name: '王伟杰',
      message: '该员工非手机类目占比偏低',
      metric_value: 14.5,
      threshold: 20,
    },
  ],
  meta: {
    elapsed_ms: null,
    rules: { LOW_NON_MOBILE_RATIO: 20, LOW_LARGE_APPLIANCE_RATIO: 10, HIGH_REFUND_RATIO: 8, max_alerts: 5 },
  },
}

// ---- Stores Rank ----
const mockStoresRank = {
  data: [
    { rank: 1, store_id: 1, store_code: 'SH001', store: '上海南京路店', gmv: 985600.00, refund: 78000.00, net_gmv: 907600.00, order_count: 712 },
    { rank: 2, store_id: 2, store_code: 'HZ001', store: '杭州西湖店', gmv: 823400.00, refund: 103200.00, net_gmv: 720200.00, order_count: 586 },
    { rank: 3, store_id: 3, store_code: 'NJ001', store: '南京新街口店', gmv: 764200.00, refund: 54300.00, net_gmv: 709900.00, order_count: 548 },
    { rank: 4, store_id: 4, store_code: 'SZ001', store: '苏州观前街店', gmv: 612800.00, refund: 38900.00, net_gmv: 573900.00, order_count: 432 },
    { rank: 5, store_id: 5, store_code: 'NB001', store: '宁波天一店', gmv: 548300.00, refund: 41500.00, net_gmv: 506800.00, order_count: 398 },
    { rank: 6, store_id: 6, store_code: 'WX001', store: '无锡崇安寺店', gmv: 432600.00, refund: 28700.00, net_gmv: 403900.00, order_count: 312 },
    { rank: 7, store_id: 7, store_code: 'CZ001', store: '常州南大街店', gmv: 265800.00, refund: 19800.00, net_gmv: 246000.00, order_count: 198 },
    { rank: 8, store_id: 8, store_code: 'HZ002', store: '杭州滨江店', gmv: 156330.50, refund: 22856.20, net_gmv: 133474.30, order_count: 70 },
  ],
  meta: { elapsed_ms: 0, sql_source: 'mock', tables: ['mock'] },
}
// ---- Store Trend ----
function mockStoreTrend(storeId) {
  const trends = {
    1: [
      { month: '2026-07', sales: 820000, refund: 68000, gmv: 752000, order_count: 580 },
      { month: '2026-08', sales: 890000, refund: 72000, gmv: 818000, order_count: 620 },
      { month: '2026-09', sales: 910000, refund: 75000, gmv: 835000, order_count: 640 },
      { month: '2026-10', sales: 945000, refund: 76000, gmv: 869000, order_count: 668 },
      { month: '2026-11', sales: 960000, refund: 79000, gmv: 881000, order_count: 690 },
      { month: '2026-12', sales: 985600, refund: 78000, gmv: 907600, order_count: 712 },
    ],
    2: [
      { month: '2026-07', sales: 720000, refund: 85000, gmv: 635000, order_count: 480 },
      { month: '2026-08', sales: 780000, refund: 95000, gmv: 685000, order_count: 520 },
      { month: '2026-09', sales: 800000, refund: 98000, gmv: 702000, order_count: 540 },
      { month: '2026-10', sales: 810000, refund: 100000, gmv: 710000, order_count: 555 },
      { month: '2026-11', sales: 830000, refund: 102000, gmv: 728000, order_count: 570 },
      { month: '2026-12', sales: 823400, refund: 103200, gmv: 720200, order_count: 586 },
    ],
    3: [
      { month: '2026-07', sales: 680000, refund: 48000, gmv: 632000, order_count: 490 },
      { month: '2026-08', sales: 710000, refund: 50000, gmv: 660000, order_count: 510 },
      { month: '2026-09', sales: 730000, refund: 52000, gmv: 678000, order_count: 525 },
      { month: '2026-10', sales: 750000, refund: 53000, gmv: 697000, order_count: 538 },
      { month: '2026-11', sales: 760000, refund: 54000, gmv: 706000, order_count: 545 },
      { month: '2026-12', sales: 764200, refund: 54300, gmv: 709900, order_count: 548 },
    ],
  }
  return {
    data: trends[storeId] || trends[1],
    meta: { elapsed_ms: 0, sql_source: 'mock', tables: ['mock'] },
  }
}

// ---- Employees Rank ----
const mockEmployeesRank = {
  data: [
    { rank: 1, employee_id: 1, employee_account: 'EMP001', employee_name: '李明华', employee: '李明华', store_name: '上海南京路店', gmv: 285600.00, refund: 18500.00, net_gmv: 267100.00, order_count: 215, avg_order_value: 1328.37, large_appliance_gmv: 42000, ecosystem_gmv: 8500 },
    { rank: 2, employee_id: 2, employee_account: 'EMP002', employee_name: '陈思远', employee: '陈思远', store_name: '上海南京路店', gmv: 245800.00, refund: 12300.00, net_gmv: 233500.00, order_count: 188, avg_order_value: 1307.45, large_appliance_gmv: 35000, ecosystem_gmv: 6200 },
    { rank: 3, employee_id: 3, employee_account: 'EMP003', employee_name: '刘晓彤', employee: '刘晓彤', store_name: '杭州西湖店', gmv: 218400.00, refund: 28900.00, net_gmv: 189500.00, order_count: 165, avg_order_value: 1323.64, large_appliance_gmv: 18000, ecosystem_gmv: 4200 },
    { rank: 4, employee_id: 4, employee_account: 'EMP004', employee_name: '赵佳怡', employee: '赵佳怡', store_name: '南京新街口店', gmv: 198600.00, refund: 9800.00, net_gmv: 188800.00, order_count: 152, avg_order_value: 1306.58, large_appliance_gmv: 25000, ecosystem_gmv: 5800 },
    { rank: 5, employee_id: 5, employee_account: 'EMP005', employee_name: '孙浩然', employee: '孙浩然', store_name: '杭州西湖店', gmv: 185200.00, refund: 15600.00, net_gmv: 169600.00, order_count: 142, avg_order_value: 1304.23, large_appliance_gmv: 12000, ecosystem_gmv: 3800 },
    { rank: 6, employee_id: 6, employee_account: 'EMP006', employee_name: '周梦琪', employee: '周梦琪', store_name: '苏州观前街店', gmv: 168500.00, refund: 8200.00, net_gmv: 160300.00, order_count: 128, avg_order_value: 1316.41, large_appliance_gmv: 22000, ecosystem_gmv: 4500 },
    { rank: 7, employee_id: 7, employee_account: 'EMP007', employee_name: '吴俊杰', employee: '吴俊杰', store_name: '宁波天一店', gmv: 152800.00, refund: 11500.00, net_gmv: 141300.00, order_count: 118, avg_order_value: 1294.92, large_appliance_gmv: 8000, ecosystem_gmv: 2200 },
    { rank: 8, employee_id: 8, employee_account: 'EMP008', employee_name: '郑雅文', employee: '郑雅文', store_name: '南京新街口店', gmv: 138400.00, refund: 7600.00, net_gmv: 130800.00, order_count: 108, avg_order_value: 1281.48, large_appliance_gmv: 15000, ecosystem_gmv: 3200 },
    { rank: 9, employee_id: 9, employee_account: 'EMP009', employee_name: '黄志强', employee: '黄志强', store_name: '无锡崇安寺店', gmv: 125600.00, refund: 6800.00, net_gmv: 118800.00, order_count: 96, avg_order_value: 1308.33, large_appliance_gmv: 10000, ecosystem_gmv: 2800 },
    { rank: 10, employee_id: 10, employee_account: 'EMP010', employee_name: '林心怡', employee: '林心怡', store_name: '苏州观前街店', gmv: 112800.00, refund: 5400.00, net_gmv: 107400.00, order_count: 88, avg_order_value: 1281.82, large_appliance_gmv: 6000, ecosystem_gmv: 1800 },
  ],
  meta: { elapsed_ms: 0, sql_source: 'mock', tables: ['mock'] },
}
// ---- Employee Trend ----
function mockEmployeeTrend(employeeId) {
  const trends = {
    1: [
      { month: '2026-07', sales: 240000, refund: 15000, gmv: 225000, order_count: 175 },
      { month: '2026-08', sales: 258000, refund: 16000, gmv: 242000, order_count: 188 },
      { month: '2026-09', sales: 265000, refund: 17000, gmv: 248000, order_count: 192 },
      { month: '2026-10', sales: 272000, refund: 18000, gmv: 254000, order_count: 198 },
      { month: '2026-11', sales: 278000, refund: 18000, gmv: 260000, order_count: 205 },
      { month: '2026-12', sales: 285600, refund: 18500, gmv: 267100, order_count: 215 },
    ],
    2: [
      { month: '2026-07', sales: 210000, refund: 10000, gmv: 200000, order_count: 160 },
      { month: '2026-08', sales: 225000, refund: 11000, gmv: 214000, order_count: 172 },
      { month: '2026-09', sales: 232000, refund: 11500, gmv: 220500, order_count: 178 },
      { month: '2026-10', sales: 238000, refund: 12000, gmv: 226000, order_count: 182 },
      { month: '2026-11', sales: 242000, refund: 12000, gmv: 230000, order_count: 185 },
      { month: '2026-12', sales: 245800, refund: 12300, gmv: 233500, order_count: 188 },
    ],
  }
  return {
    data: trends[employeeId] || trends[1],
    meta: { elapsed_ms: 0, sql_source: 'mock', tables: ['mock'] },
  }
}

// ---- Order Filters ----
const mockOrderFilters = {
  data: {
    months: ['2026-12', '2026-11', '2026-10', '2026-09', '2026-08', '2026-07'],
    stores: [
      { id: 1, value: '1', label: '上海南京路店' },
      { id: 2, value: '2', label: '杭州西湖店' },
      { id: 3, value: '3', label: '南京新街口店' },
      { id: 4, value: '4', label: '苏州观前街店' },
      { id: 5, value: '5', label: '宁波天一店' },
      { id: 6, value: '6', label: '无锡崇安寺店' },
    ],
    employees: [
      { id: 1, value: '1', label: '李明华' },
      { id: 2, value: '2', label: '陈思远' },
      { id: 3, value: '3', label: '刘晓彤' },
    ],
    categories: ['手机', '白电', '厨小电', '配件', '生态链', '智能穿戴'],
    statuses: ['已完成', '已发货', '已确认', '已签收'],
    transaction_types: ['SALE', 'REFUND', 'ALL'],
  },
  meta: { elapsed_ms: 0, sql_source: 'mock' },
}

// ---- Orders List ----
function mockOrders(params) {
  const txType = params.transaction_type || 'SALE'
  const allRows = [
    { transaction_type: 'SALE', id: 1001, month: '2026-12', store_id: 1, employee_id: 1, product_id: 101, store_name: '上海南京路店', employee_name: '李明华', order_no: 'SA202612001', sa_order_no: 'SA202612001', od_order_no: 'OD202612001', platform_order_no: 'PF202612001', sku: 'SKU-PH-001', product_name: '小米15 Pro 256G', category: '手机', quantity: 1, amount: 5299.00, order_status: '已完成', order_source: '线下门店', transaction_time: '2026-12-20T14:30:00', batch_id: 12, source_row_no: 1 },
    { transaction_type: 'SALE', id: 1002, month: '2026-12', store_id: 1, employee_id: 2, product_id: 102, store_name: '上海南京路店', employee_name: '陈思远', order_no: 'SA202612002', sa_order_no: 'SA202612002', od_order_no: 'OD202612002', platform_order_no: 'PF202612002', sku: 'SKU-WB-001', product_name: '米家空调1.5匹', category: '白电', quantity: 1, amount: 2899.00, order_status: '已发货', order_source: '线下门店', transaction_time: '2026-12-20T15:10:00', batch_id: 12, source_row_no: 2 },
    { transaction_type: 'SALE', id: 1003, month: '2026-12', store_id: 2, employee_id: 3, product_id: 103, store_name: '杭州西湖店', employee_name: '刘晓彤', order_no: 'SA202612003', sa_order_no: 'SA202612003', od_order_no: 'OD202612003', platform_order_no: 'PF202612003', sku: 'SKU-PH-002', product_name: 'Redmi K80 Pro', category: '手机', quantity: 2, amount: 5998.00, order_status: '已完成', order_source: '线下门店', transaction_time: '2026-12-19T16:20:00', batch_id: 12, source_row_no: 3 },
    { transaction_type: 'SALE', id: 1004, month: '2026-12', store_id: 2, employee_id: 5, product_id: 104, store_name: '杭州西湖店', employee_name: '孙浩然', order_no: 'SA202612004', sa_order_no: 'SA202612004', od_order_no: 'OD202612004', platform_order_no: 'PF202612004', sku: 'SKU-AC-001', product_name: '米家空气净化器Pro', category: '厨小电', quantity: 1, amount: 1499.00, order_status: '已签收', order_source: '线下门店', transaction_time: '2026-12-19T11:00:00', batch_id: 12, source_row_no: 4 },
    { transaction_type: 'SALE', id: 1005, month: '2026-12', store_id: 3, employee_id: 4, product_id: 105, store_name: '南京新街口店', employee_name: '赵佳怡', order_no: 'SA202612005', sa_order_no: 'SA202612005', od_order_no: 'OD202612005', platform_order_no: 'PF202612005', sku: 'SKU-PH-003', product_name: '小米15 Ultra', category: '手机', quantity: 1, amount: 6499.00, order_status: '已完成', order_source: '线下门店', transaction_time: '2026-12-18T13:45:00', batch_id: 12, source_row_no: 5 },
    { transaction_type: 'SALE', id: 1006, month: '2026-12', store_id: 3, employee_id: 8, product_id: 106, store_name: '南京新街口店', employee_name: '郑雅文', order_no: 'SA202612006', sa_order_no: 'SA202612006', od_order_no: 'OD202612006', platform_order_no: 'PF202612006', sku: 'SKU-WB-002', product_name: '米家冰箱450L', category: '白电', quantity: 1, amount: 3299.00, order_status: '已确认', order_source: '线下门店', transaction_time: '2026-12-18T09:30:00', batch_id: 12, source_row_no: 6 },
    { transaction_type: 'SALE', id: 1007, month: '2026-12', store_id: 4, employee_id: 6, product_id: 107, store_name: '苏州观前街店', employee_name: '周梦琪', order_no: 'SA202612007', sa_order_no: 'SA202612007', od_order_no: 'OD202612007', platform_order_no: 'PF202612007', sku: 'SKU-AC-002', product_name: '米家扫地机器人', category: '厨小电', quantity: 1, amount: 1999.00, order_status: '已发货', order_source: '线下门店', transaction_time: '2026-12-17T15:20:00', batch_id: 12, source_row_no: 7 },
    { transaction_type: 'SALE', id: 1008, month: '2026-12', store_id: 4, employee_id: 10, product_id: 108, store_name: '苏州观前街店', employee_name: '林心怡', order_no: 'SA202612008', sa_order_no: 'SA202612008', od_order_no: 'OD202612008', platform_order_no: 'PF202612008', sku: 'SKU-EC-001', product_name: '小米手环9 Pro', category: '智能穿戴', quantity: 3, amount: 1497.00, order_status: '已完成', order_source: '线下门店', transaction_time: '2026-12-17T10:15:00', batch_id: 12, source_row_no: 8 },
    { transaction_type: 'REFUND', id: 2001, month: '2026-12', store_id: 2, employee_id: 3, product_id: 103, store_name: '杭州西湖店', employee_name: '刘晓彤', order_no: 'RE202612001', sa_order_no: 'SA202612003', od_order_no: '', platform_order_no: 'PF202612003', sku: 'SKU-PH-002', product_name: 'Redmi K80 Pro', category: '手机', quantity: -1, amount: -2999.00, order_status: '已退款', order_source: '线下门店', transaction_time: '2026-12-20T10:00:00', batch_id: 12, source_row_no: 9 },
    { transaction_type: 'REFUND', id: 2002, month: '2026-12', store_id: 1, employee_id: 1, product_id: 109, store_name: '上海南京路店', employee_name: '李明华', order_no: 'RE202612002', sa_order_no: 'SA202611080', od_order_no: '', platform_order_no: 'PF202611080', sku: 'SKU-EC-002', product_name: '小米充电宝', category: '配件', quantity: -1, amount: -199.00, order_status: '已退款', order_source: '线下门店', transaction_time: '2026-12-19T14:00:00', batch_id: 12, source_row_no: 10 },
  ]

  let rows = allRows
  if (txType === 'SALE') rows = allRows.filter(function(r) { return r.transaction_type === 'SALE' })
  if (txType === 'REFUND') rows = allRows.filter(function(r) { return r.transaction_type === 'REFUND' })

  if (params.month) {
    rows = rows.filter(function(r) { return r.month === params.month })
  }

  return {
    data: {
      total: rows.length,
      page: params.page || 1,
      page_size: params.page_size || 50,
      rows: rows,
    },
    meta: { elapsed_ms: 0, sql_source: 'mock', tables: ['mock'] },
  }
}

// ---- Order Detail ----
function mockOrderDetail(txType, id) {
  if (txType === 'SALE') {
    return {
      data: {
        transaction_type: 'SALE',
        id: Number(id),
        store_id: 1,
        store_name: '上海南京路店',
        store_code: 'SH001',
        employee_id: 1,
        employee_name: '李明华',
        salesperson_name: '李明华',
        salesperson_account: 'EMP001',
        order_no: 'SA20261200' + (Number(id) % 100),
        sa_order_no: 'SA20261200' + (Number(id) % 100),
        od_order_no: 'OD20261200' + (Number(id) % 100),
        platform_order_no: 'PF20261200' + (Number(id) % 100),
        product_name: '小米15 Pro 256G',
        product_sku: 'SKU-PH-001',
        category: '手机',
        category_l1: '手机',
        category_l2: '智能手机',
        quantity: 1,
        amount: 5299.00,
        actual_price: 5299.00,
        original_price: 5499.00,
        order_status: '已完成',
        order_source: '线下门店',
        order_type: '销售',
        payment_method: '现金',
        delivery_method: '自提',
        transaction_time: '2026-12-20T14:30:00',
        pay_time: '2026-12-20T14:28:00',
        delivery_time: '2026-12-20T14:35:00',
        month: '2026-12',
        batch_id: 12,
        sn: 'SN2026PH001',
        barcode_69: '6901234567890',
      },
      meta: { elapsed_ms: 0, sql_source: 'mock' },
    }
  } else {
    return {
      data: {
        transaction_type: 'REFUND',
        id: Number(id),
        store_id: 2,
        store_name: '杭州西湖店',
        store_code: 'HZ001',
        employee_id: 3,
        employee_name: '刘晓彤',
        salesperson_name: '刘晓彤',
        salesperson_account: 'EMP003',
        order_no: 'RE20261200' + (Number(id) % 100),
        sa_order_no: 'SA202612003',
        return_order_no: 'RE20261200' + (Number(id) % 100),
        platform_order_no: 'PF202612003',
        product_name: 'Redmi K80 Pro',
        product_sku: 'SKU-PH-002',
        category: '手机',
        category_l1: '手机',
        category_l2: '智能手机',
        quantity: -1,
        amount: -2999.00,
        refund_total: 2999.00,
        return_status: '已退款',
        return_type: '质量问题',
        order_source: '线下门店',
        transaction_time: '2026-12-20T10:00:00',
        return_time: '2026-12-20T10:00:00',
        original_pay_time: '2026-12-19T16:20:00',
        month: '2026-12',
        batch_id: 12,
        sn: 'SN2026PH002',
        barcode_69: '6901234567891',
      },
      meta: { elapsed_ms: 0, sql_source: 'mock' },
    }
  }
}

// 导出所有 mock 函数和数据
export {
  MOCK_MONTH,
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
}
