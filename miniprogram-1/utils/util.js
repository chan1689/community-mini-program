/**
 * 时间格式化函数
 * @param {string|Date|number} time 时间值（支持Date对象、ISO时间字符串、时间戳）
 * @param {string} format 格式化模板，默认 'YYYY-MM-DD HH:mm'
 * @returns {string} 格式化后的时间字符串
 */
const formatTime = (time, format = 'YYYY-MM-DD HH:mm') => {
  // 容错处理：无效时间直接返回空字符串
  if (!time) return '';
  
  // 兼容各种入参类型，转成Date对象
  const date = new Date(time);
  // 校验时间是否有效，无效直接返回空
  if (isNaN(date.getTime())) return '';

  // 提取时间各部分，自动补零
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  const seconds = String(date.getSeconds()).padStart(2, '0');

  // 替换模板，支持自定义格式
  return format
    .replace('YYYY', year)
    .replace('MM', month)
    .replace('DD', day)
    .replace('HH', hours)
    .replace('mm', minutes)
    .replace('ss', seconds);
};

// 导出函数
module.exports = {
  formatTime
};