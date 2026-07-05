// utils/parkingFee.js
const { getGlobalConfig } = require('../config/config');

/**
 * 计算停车费用
 * @param {Date} enterTime 入场时间
 * @param {Date} exitTime 离场时间
 * @returns { parkDuration: 分钟数, totalFee: 费用 }
 */
async function calcParkingFee(enterTime, exitTime) {
  // 读取全局计费规则
  const freeMinutes = parseInt(await getGlobalConfig('free_minutes')) || 30;
  const feePerHour = parseFloat(await getGlobalConfig('fee_per_hour')) || 5;
  const dailyMaxFee = parseFloat(await getGlobalConfig('daily_max_fee')) || 30;

  // 计算停车时长（分钟）
  const diffMs = exitTime.getTime() - enterTime.getTime();
  const parkDuration = Math.floor(diffMs / (1000 * 60)); // 总分钟数

  // 免费时长内，费用为0
  if (parkDuration <= freeMinutes) {
    return { parkDuration, totalFee: 0 };
  }

  // 计算计费时长（扣除免费时长）
  const chargeMinutes = parkDuration - freeMinutes;
  // 按小时计费，不足1小时按1小时算
  const chargeHours = Math.ceil(chargeMinutes / 60);
  // 计算费用，不超过单日封顶
  let totalFee = chargeHours * feePerHour;
  totalFee = Math.min(totalFee, dailyMaxFee);

  return {
    parkDuration,
    totalFee: parseFloat(totalFee.toFixed(2)) // 保留2位小数
  };
}

module.exports = { calcParkingFee };