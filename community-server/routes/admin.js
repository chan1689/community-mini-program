const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const auth = require('../middleware/auth');
const pool = require('../config/db');
const checkRole = require('../middleware/checkRole');

// 仅允许admin访问所有管理员接口

// 仪表盘数据
router.get('/dashboard', auth, checkRole('admin'),async (req, res) => {
  try {
    // 业主总数
    const [ownerRes] = await pool.query('SELECT COUNT(*) as count FROM users WHERE role = ?', ['owner']);
    // 物业总数
    const [propertyRes] = await pool.query('SELECT COUNT(*) as count FROM users WHERE role = ?', ['property']);
    // 报修总数
    const [repairRes] = await pool.query('SELECT COUNT(*) as count FROM repairs');
    // 未完成报修
    const [unfinishedRes] = await pool.query('SELECT COUNT(*) as count FROM repairs WHERE status != ?', ['已完成']);

    res.json({
      code: 200,
      data: {
        ownerCount: ownerRes[0].count,
        propertyCount: propertyRes[0].count,
        repairCount: repairRes[0].count,
        unfinishedRepairCount: unfinishedRes[0].count
      }
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ 
      code: 500, 
      msg: '获取数据失败' 
    });
  }
});

// 用户列表
router.get('/list', auth, checkRole('admin'), async (req, res) => {
  try {
    // 获取分页+筛选参数
    const page = parseInt(req.query.page) || 1;
    const size = parseInt(req.query.size) || 10;
    const keyword = req.query.keyword || '';
    const building = req.query.building || '';
    const role = req.query.role || '';

    // 计算偏移量
    const offset = (page - 1) * size;

    // 构造查询条件（修复版，确保 LIKE 正确）
    let whereConditions = [];
    const queryParams = [];

    if (keyword) {
      whereConditions.push(
        '(username LIKE ? OR phone LIKE ? OR CONCAT(building, room) LIKE ?)'
      );
      queryParams.push('%' + keyword + '%', '%' + keyword + '%', '%' + keyword + '%');
    }
    if (building && building !== '全部楼栋') {
      whereConditions.push('building = ?');
      queryParams.push(building);
    }
    if (role && role !== 'undefined') {
      whereConditions.push('role = ?');
      queryParams.push(role);
    }

    // 如果当前登录用户是物业，强制只看自己负责的业主
    const currentUser = req.user; // 从 auth 中间件获取当前登录用户
    if (currentUser.role === 'property') {
      whereConditions.push('property_id = ?');
      queryParams.push(currentUser.id);
    }
    // 拼接 WHERE 子句
    const whereClause = whereConditions.length > 0 ? 'WHERE ' + whereConditions.join(' AND ') : '';


    // 查询总数
    const countQuery = `SELECT COUNT(*) AS total FROM users ${whereClause}`;
    const [countResult] = await pool.query(countQuery, queryParams);
    const total = countResult[0].total;

    // 查询列表数据
    const listQuery = `
      SELECT id, username, phone, building, room, role, property_id, avatar, status, create_time
      FROM users 
      ${whereClause} 
      ORDER BY create_time DESC 
      LIMIT ? OFFSET ?
    `;
    const [userList] = await pool.query(listQuery, [...queryParams, size, offset]);

    res.json({
      code: 200,
      data: {
        list: userList,
        total: total
      }
    });
  } catch (err) {
    console.error('获取用户列表失败:', err);
    res.status(500).json({ code: 500, msg: '获取用户列表失败' });
  }
});

// 更新用户信息（仅管理员）
router.put('/update', auth, checkRole('admin'), async (req, res) => {
  const { id, username, building, room, role, propertyId, status } = req.body;

  // 关键：如果 status 是 undefined/null，就强制设为 1（启用）
  const finalStatus = status ?? 1;

  // 额外保护：管理员账号不允许被禁用
  if (role === 'admin' && finalStatus === 0) {
    return res.status(400).json({ code: 400, msg: '管理员账号不可禁用' });
  }
  try {
    await pool.query(
      `UPDATE users 
      SET username = ?, building = ?, room = ?, role = ?, property_id = ?, 
      status = ? WHERE id = ?`,
      [username, building, room, role, propertyId, finalStatus, id]
    );
    res.json({ 
      code: 200, 
      msg: '更新成功' 
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ 
      code: 500, 
      msg: '更新失败' 
    });
  }
});

// 重置用户密码（仅管理员）
router.post('/reset-pwd', auth, checkRole('admin'), async (req, res) => {
  const { id, newPassword } = req.body;
  const bcrypt = require('bcryptjs');
  const hashedPwd = await bcrypt.hash(newPassword, 10);
  try {
    await pool.query('UPDATE users SET password = ? WHERE id = ?', [hashedPwd, id]);
    res.json({ 
      code: 200, 
      msg: '密码重置成功' 
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ 
      code: 500, 
      msg: '重置密码失败' 
    });
  }
});

// 删除用户（仅管理员）
router.delete('/delete/:id', auth, checkRole('admin'), async (req, res) => {
  const { id } = req.params;
  try {
    await pool.query('DELETE FROM users WHERE id = ?', [id]);
    res.json({ 
      code: 200, 
      msg: '删除成功' 
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ 
      code: 500, 
      msg: '删除失败' 
    });
  }
});
//分配业主给物业管理
router.get('/property/distribute', auth, checkRole('admin'), async (req, res) => {
  try {
    const [properties] = await pool.query('SELECT id, username FROM users WHERE role = "property"');
    res.json({ code: 200, data: properties });
  } catch (err) {
    res.status(500).json({ code: 500, msg: '获取物业列表失败' });
  }
});

// 新增物业账号
router.post('/users/property', checkRole('admin'), async (req, res) => {
  const { username, password, phone } = req.body;
  try {
    //加密密码
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);
    const [result] = await pool.query(
      'INSERT INTO users (username, password, phone, role, status) VALUES (?, ?, ?, ?, 1)',
      [username, hashedPassword, phone, 'property']
    );
    await connection.commit();
    res.json({ 
      code: 200, 
      msg: '新增物业账号成功', 
      data: { id: result.insertId } 
    });
  } catch (err) {
    await connection.rollback();
    res.status(500).json({ 
      code: 500, 
      msg: '新增失败' 
    });
  }
});

// 禁用/启用用户
router.put('/users/:id/status', checkRole('admin'), async (req, res) => {
  const { id } = req.params;
  const { status } = req.body; // 1-启用 0-禁用
  try {
    await pool.query('UPDATE users SET status = ? WHERE id = ?', [status, id]);
    res.json({ 
      code: 200, 
      msg: status ? '启用成功' : '禁用成功' 
    });
  } catch (err) {
    res.status(500).json({ 
      code: 500, 
      msg: '操作失败' 
    });
  }
});

module.exports = router;