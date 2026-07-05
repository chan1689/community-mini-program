const pool = require('../config/db');

// 读取全局配置
async function getGlobalConfig(key) {
  try {
    const [rows] = await pool.query(
      'SELECT page_size, notice_push, free_minutes, fee_per_hour, daily_max_fee FROM global_config WHERE id = 1'
    );

    const defaultConfig = {
      page_size: 10,
      notice_push: 1,
      free_minutes: 30,    // 免费停车时长默认值
      fee_per_hour: 5.00,  // 每小时费用默认值
      daily_max_fee: 30.00 // 单日封顶费用默认值
    };

    if (rows.length === 0) return defaultConfig[key];
    return rows[0][key] ?? defaultConfig[key];
  } catch (err) {
    console.error('读取配置失败', err);
    return {
      page_size: 10,
      notice_push: 1,
      free_minutes: 30,
      fee_per_hour: 5.00,
      daily_max_fee: 30.00
    }[key];
  }
}

module.exports = { getGlobalConfig };