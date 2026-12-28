// 数值格式化工具

/**
 * 格式化金额（元）
 * 1234567.89 -> "¥1,234,567.89"
 * 简化版：超过万元用"万"单位
 */
export function formatYuan(value) {
  if (value === null || value === undefined) return '--';
  const num = Number(value);
  if (isNaN(num)) return '--';
  const abs = Math.abs(num);
  if (abs >= 10000) {
    const wan = num / 10000;
    return '¥' + wan.toFixed(1) + '万';
  }
  return '¥' + num.toFixed(2);
}

/**
 * 格式化百分比
 * 12.34 -> "12.3%"
 */
export function formatPct(value) {
  if (value === null || value === undefined) return '--';
  const num = Number(value);
  if (isNaN(num)) return '--';
  return num.toFixed(1) + '%';
}

/**
 * 四舍五入为整数字符串
 */
export function formatInt(value) {
  if (value === null || value === undefined) return '--';
  const num = Number(value);
  if (isNaN(num)) return '--';
  return Math.round(num).toString();
}

/**
 * 截断长文本
 */
export function truncate(str, maxLen = 12) {
  if (!str) return '';
  return str.length > maxLen ? str.slice(0, maxLen) + '…' : str;
}
