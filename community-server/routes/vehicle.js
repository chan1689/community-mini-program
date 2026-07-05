const express = require('express');
const router = express.Router();
const pool = require('../config/db');
const authMiddleware = require('../middleware/auth');
const checkRole = require('../middleware/checkRole');

// ====================== 业主端接口 ======================
/**
 * 业主提交车辆绑定申请
 * POST /vehicle/bind
 * 权限：业主 owner
 */
router.post('/bind', authMiddleware, checkRole('owner'), async (req, res) => {
  try {
    const { car_number, car_type = 'private' } = req.body;
    const userId = req.user.id;

    // 校验参数
    if (!car_number?.trim()) {
      return res.json({ code: 400, msg: '车牌号不能为空' });
    }

    // 检查车牌号是否已被绑定
    const [existCar] = await pool.query(
      'SELECT id FROM owner_vehicles WHERE car_number = ?',
      [car_number.trim()]
    );
    if (existCar.length > 0) {
      return res.json({ code: 400, msg: '该车牌号已被绑定' });
    }

    // 插入绑定申请
    await pool.query(
      'INSERT INTO owner_vehicles (user_id, car_number, car_type) VALUES (?, ?, ?)',
      [userId, car_number.trim(), car_type]
    );

    res.json({ code: 200, msg: '提交成功，等待物业审核' });
  } catch (err) {
    console.error('车辆绑定申请失败:', err);
    res.json({ code: 500, msg: '服务器错误，提交失败' });
  }
});

/**
 * 业主获取自己的车辆列表
 * GET /vehicle/my-list
 * 权限：业主 owner
 */
router.get('/my-list', authMiddleware, checkRole('owner'), async (req, res) => {
  try {
    const userId = req.user.id;
    const [list] = await pool.query(
      'SELECT * FROM owner_vehicles WHERE user_id = ? ORDER BY create_time DESC',
      [userId]
    );
    res.json({ code: 200, msg: '获取成功', data: list });
  } catch (err) {
    console.error('获取我的车辆失败:', err);
    res.json({ code: 500, msg: '服务器错误，获取失败' });
  }
});

/**
 * 业主解绑车辆
 * POST /vehicle/unbind/:id
 * 权限：业主 owner
 */
router.post('/unbind/:id', authMiddleware, checkRole('owner'), async (req, res) => {
  try {
    const vehicleId = req.params.id;
    const userId = req.user.id;

    // 校验车辆是否属于当前用户
    const [vehicle] = await pool.query(
      'SELECT id FROM owner_vehicles WHERE id = ? AND user_id = ?',
      [vehicleId, userId]
    );
    if (vehicle.length === 0) {
      return res.json({ code: 403, msg: '无权限操作该车辆' });
    }

    // 删除绑定记录
    await pool.query('DELETE FROM owner_vehicles WHERE id = ?', [vehicleId]);
    res.json({ code: 200, msg: '解绑成功' });
  } catch (err) {
    console.error('解绑车辆失败:', err);
    res.json({ code: 500, msg: '服务器错误，解绑失败' });
  }
});

// ====================== 物业端接口 ======================
/**
 * 物业获取车辆绑定申请列表（分页）
 * GET /vehicle/audit-list
 * 权限：物业 property
 */
router.get('/audit-list', authMiddleware, checkRole('property'), async (req, res) => {
  try {
    const pageNum = parseInt(req.query.pageNum) || 1;
    const pageSize = parseInt(req.query.pageSize) || 10;
    const status = req.query.status; // 可选：按审核状态筛选
    const offset = (pageNum - 1) * pageSize;

    // 条件拼接
    let whereSql = '';
    let params = [];
    if (status !== undefined && status !== '') {
      whereSql = 'WHERE v.status = ?';
      params.push(status);
    }

    // 分页查询，关联用户名
    const querySql = `
      SELECT v.*, u.username, u.phone, u.building, u.room 
      FROM owner_vehicles v
      JOIN users u ON v.user_id = u.id
      ${whereSql}
      ORDER BY v.create_time DESC
      LIMIT ? OFFSET ?
    `;
    params.push(pageSize, offset);

    const [list] = await pool.query(querySql, params);

    // 查询总条数
    const countSql = `SELECT COUNT(*) AS total FROM owner_vehicles v ${whereSql}`;
    const [countRes] = await pool.query(countSql, params.slice(0, -2));
    const total = countRes[0].total;

    res.json({
      code: 200,
      msg: '获取成功',
      data: { list, pageNum, pageSize, total }
    });
  } catch (err) {
    console.error('获取审核列表失败:', err);
    res.json({ code: 500, msg: '服务器错误，获取失败' });
  }
});

/**
 * 物业审核车辆绑定申请
 * POST /vehicle/audit/:id
 * 权限：物业 property
 */
router.post('/audit/:id', authMiddleware, checkRole('property'), async (req, res) => {
  try {
    const vehicleId = req.params.id;
    const { status, reject_reason } = req.body; // status:1=通过，2=驳回

    if (![1, 2].includes(status)) {
      return res.json({ code: 400, msg: '审核状态参数错误' });
    }
    if (status === 2 && !reject_reason?.trim()) {
      return res.json({ code: 400, msg: '驳回请填写驳回原因' });
    }

    // 更新审核状态
    await pool.query(
      'UPDATE owner_vehicles SET status = ?, reject_reason = ?, audit_time = NOW() WHERE id = ?',
      [status, status === 2 ? reject_reason : null, vehicleId]
    );

    res.json({ code: 200, msg: status === 1 ? '审核通过' : '已驳回' });
  } catch (err) {
    console.error('审核车辆失败:', err);
    res.json({ code: 500, msg: '服务器错误，审核失败' });
  }
});

module.exports = router;