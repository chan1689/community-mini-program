const express = require('express');
const router = express.Router();
const pool = require('../config/db'); // 数据库连接
const authMiddleware = require('../middleware/auth'); 
const checkRole = require('../middleware/checkRole'); 

// ======================
// 1. 获取系统基础配置
// ======================
router.get('/config', authMiddleware, async (req, res) => {
  try {
    // 查询系统基础信息
    const [sysInfoRows] = await pool.query('SELECT * FROM sys_info WHERE id = 1');
    // 查询全局参数配置
    const [globalConfigRows] = await pool.query('SELECT * FROM global_config WHERE id = 1');

    // 兜底默认值
    const defaultSysInfo = {
      id: 1,
      name: '小区管理系统',
      version: 'v1.0.0',
      copyright: '© 2026 毕业设计',
      service_phone: '020-12345678'
    };
    const defaultGlobalConfig = {
      id: 1,
      page_size: 10,
      notice_push: 1, // 1=开启，0=关闭
      free_minutes: 30,    
      fee_per_hour: 5.00,  
      daily_max_fee: 30.00 
    };

    res.json({
      code: 200,
      data: {
        sysInfo: sysInfoRows[0] || defaultSysInfo,
        globalConfig: globalConfigRows[0] || defaultGlobalConfig
      }
    });
  } catch (err) {
    console.error('获取系统配置失败:', err);
    res.status(500).json({ code: 500, msg: '获取系统配置失败' });
  }
});

// ======================
// 2. 更新系统基础配置（仅管理员）
// ======================
router.put('/config', authMiddleware, checkRole('admin'), async (req, res) => {
  try {
    const { sysInfo, globalConfig } = req.body;
    console.log('后端接收到的globalConfig', globalConfig);
    
    // 确保ID为1（单条记录）
    sysInfo.id = 1;
    globalConfig.id = 1;
    // 确保计费字段被更新
    const updateConfig = {
      page_size: globalConfig.page_size,
      notice_push: globalConfig.notice_push,
      free_minutes: globalConfig.free_minutes,    // 新增
      fee_per_hour: globalConfig.fee_per_hour,  // 新增
      daily_max_fee: globalConfig.daily_max_fee // 新增
    };
    console.log('最终要更新到数据库的配置', updateConfig);

    // 更新系统基础信息
    await pool.query('REPLACE INTO sys_info SET ?', [sysInfo]);
    // 更新全局参数配置
    await pool.query('UPDATE global_config SET ? WHERE id = 1', [updateConfig]);
    res.json({ code: 200, msg: '系统配置保存成功' });
  } catch (err) {
    console.error('保存系统配置失败:', err);
    res.status(500).json({ code: 500, msg: '保存系统配置失败' });
  }
});

module.exports = router;