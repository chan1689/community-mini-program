const express = require('express');
const router = express.Router();
const pool = require('../config/db'); // 数据库连接
const authMiddleware = require('../middleware/auth'); // 登录验证
const checkRole = require('../middleware/checkRole'); // 角色校验

// ======================
// 1. 获取小区信息（所有角色可访问）
// ======================
router.get('/info', authMiddleware, async (req, res) => {
  try {
    // 查询小区信息（id=1 固定存储）
    const [rows] = await pool.query('SELECT * FROM community_info WHERE id = 1');
    if (rows.length === 0) {
      return res.status(404).json({ code: 404, msg: '小区信息未配置' });
    }
    res.json({ code: 200, data: rows[0] });
  } catch (err) {
    console.error('获取小区信息失败:', err);
    res.status(500).json({ code: 500, msg: '获取小区信息失败' });
  }
});

// ======================
// 2. 更新小区信息（仅管理员可访问）
// ======================
router.put('/info', authMiddleware, checkRole('admin'), async (req, res) => {
  try {
    // 获取表单参数
    const { name, address, phone, description, establish_time, property_company } = req.body;
    const updateBy = req.user.id; // 当前登录管理员ID

    // 更新小区信息
    const [result] = await pool.query(
      `UPDATE community_info 
       SET name=?, address=?, phone=?, description=?, establish_time=?, property_company=?, update_by=? 
       WHERE id=1`,
      [name, address, phone, description, establish_time, property_company, updateBy]
    );

    // 返回结果
    if (result.affectedRows > 0) {
      res.json({ code: 200, msg: '小区信息更新成功' });
    } else {
      res.json({ code: 400, msg: '小区信息更新失败' });
    }
  } catch (err) {
    console.error('更新小区信息失败:', err);
    res.status(500).json({ code: 500, msg: '更新小区信息失败' });
  }
});

module.exports = router;