const express = require('express');
const router = express.Router();
const pool = require('../config/db');
const authMiddleware = require('../middleware/auth');
const checkRole = require('../middleware/checkRole');
const { calcParkingFee } = require('../utils/parkingFee');

// 
/**
 * 根据车牌号查询待缴费记录
 * GET /parking/unpaid?car_number=xxx
 * 权限：登录用户均可访问（业主帮访客缴费）
 */
router.get('/unpaid', authMiddleware, async (req, res) => {
  try {
    const { car_number } = req.query;
    if (!car_number?.trim()) {
      return res.json({ code: 400, msg: '车牌号不能为空' });
    }

    // 查询待支付的离场记录（已录离场，未支付）
    const [records] = await pool.query(
      'SELECT * FROM parking_records WHERE car_number = ? AND pay_status = 0 AND exit_time IS NOT NULL ORDER BY enter_time DESC',
      [car_number.trim()]
    );

    res.json({ code: 200, msg: '获取成功', data: records });
  } catch (err) {
    console.error('查询待缴费记录失败:', err);
    res.json({ code: 500, msg: '服务器错误，查询失败' });
  }
});

/**
 * 模拟支付停车费
 * POST /parking/pay/:id
 * 权限：登录用户均可访问
 */
router.post('/pay/:id', authMiddleware, async (req, res) => {
  try {
    const recordId = req.params.id;
    const userId = req.user.id;

    // 校验记录是否存在、是否待支付
    const [record] = await pool.query(
      'SELECT * FROM parking_records WHERE id = ? AND pay_status = 0',
      [recordId]
    );
    if (record.length === 0) {
      return res.json({ code: 400, msg: '缴费记录不存在或已支付' });
    }

    // 模拟支付，更新支付状态
    await pool.query(
      'UPDATE parking_records SET pay_status = 1, pay_time = NOW(), user_id = ? WHERE id = ?',
      [userId, recordId]
    );

    res.json({ code: 200, msg: '支付成功' });
  } catch (err) {
    console.error('支付停车费失败:', err);
    res.json({ code: 500, msg: '服务器错误，支付失败' });
  }
});


/**
 * 业主获取自己的停车记录
 * GET /parking/my-records
 * 权限：业主 owner
 */
router.get('/my-records', authMiddleware, checkRole('owner'), async (req, res) => {
  try {
    const userId = req.user.id;
    const pageNum = parseInt(req.query.pageNum) || 1;
    const pageSize = parseInt(req.query.pageSize) || 10;
    const offset = (pageNum - 1) * pageSize;

    // 先查业主绑定的所有车牌号
    const [vehicles] = await pool.query(
      'SELECT car_number FROM owner_vehicles WHERE user_id = ? AND status = 1',
      [userId]
    );
    const carNumbers = vehicles.map(item => item.car_number);
    if (carNumbers.length === 0) {
      return res.json({ code: 200, msg: '获取成功', data: { list: [], total: 0, pageNum, pageSize } });
    }

    // 分页查询停车记录
    const [list] = await pool.query(
      'SELECT * FROM parking_records WHERE car_number IN (?) ORDER BY enter_time DESC LIMIT ? OFFSET ?',
      [carNumbers, pageSize, offset]
    );
    // 查询总条数
    const [countRes] = await pool.query(
      'SELECT COUNT(*) AS total FROM parking_records WHERE car_number IN (?)',
      [carNumbers]
    );
    const total = countRes[0].total;

    res.json({
      code: 200,
      msg: '获取成功',
      data: { list, pageNum, pageSize, total }
    });
  } catch (err) {
    console.error('获取我的停车记录失败:', err);
    res.json({ code: 500, msg: '服务器错误，获取失败' });
  }
});


/**
 * 物业手动录入车辆入场
 * POST /parking/enter
 * 权限：物业 property
 */
router.post('/enter', authMiddleware, checkRole('property'), async (req, res) => {
  try {
    const { car_number, enter_time } = req.body;
    if (!car_number?.trim()) {
      return res.json({ code: 400, msg: '车牌号不能为空' });
    }

    // 检查是否有未离场的记录
    const [existRecord] = await pool.query(
      'SELECT id FROM parking_records WHERE car_number = ? AND exit_time IS NULL',
      [car_number.trim()]
    );
    if (existRecord.length > 0) {
      return res.json({ code: 400, msg: '该车辆已有入场记录，尚未离场' });
    }

    // 自动关联业主ID（如果是已绑定的车辆）
    let userId = null;
    const [vehicle] = await pool.query(
      'SELECT user_id FROM owner_vehicles WHERE car_number = ? AND status = 1',
      [car_number.trim()]
    );
    if (vehicle.length > 0) {
      userId = vehicle[0].user_id;
    }

    // 插入入场记录
    const [result] = await pool.query(
      'INSERT INTO parking_records (car_number, user_id, enter_time) VALUES (?, ?, ?)',
      [car_number.trim(), userId, enter_time || new Date()]
    );

    res.json({ code: 200, msg: '入场记录录入成功', data: { id: result.insertId } });
  } catch (err) {
    console.error('录入入场记录失败:', err);
    res.json({ code: 500, msg: '服务器错误，录入失败' });
  }
});

/**
 * 物业手动录入车辆离场，自动计算费用
 * POST /parking/exit
 * 权限：物业 property
 */
router.post('/exit', authMiddleware, checkRole('property'), async (req, res) => {
  try {
    const { car_number, exit_time } = req.body;
    if (!car_number?.trim()) {
      return res.json({ code: 400, msg: '车牌号不能为空' });
    }

    // 查询未离场的入场记录
    const [record] = await pool.query(
      'SELECT id, enter_time FROM parking_records WHERE car_number = ? AND exit_time IS NULL',
      [car_number.trim()]
    );
    if (record.length === 0) {
      return res.json({ code: 400, msg: '未找到该车辆的入场记录' });
    }

    const { id, enter_time } = record[0];
    const exitTime = exit_time ? new Date(exit_time) : new Date();
    // 计算停车时长和费用
    const { parkDuration, totalFee } = await calcParkingFee(new Date(enter_time), exitTime);

    // 更新离场信息
    await pool.query(
      'UPDATE parking_records SET exit_time = ?, park_duration = ?, total_fee = ?, pay_status = ? WHERE id = ?',
      [exitTime, parkDuration, totalFee, totalFee === 0 ? 2 : 0, id]
    );

    res.json({
      code: 200,
      msg: '离场记录录入成功',
      data: { parkDuration, totalFee, payStatus: totalFee === 0 ? '免费放行' : '待支付' }
    });
  } catch (err) {
    console.error('录入离场记录失败:', err);
    res.json({ code: 500, msg: '服务器错误，录入失败' });
  }
});

/**
 * 物业获取停车记录列表（分页）
 * GET /parking/list
 * 权限：物业 property
 */
router.get('/list', authMiddleware, checkRole('property'), async (req, res) => {
  try {
    const pageNum = parseInt(req.query.pageNum) || 1;
    const pageSize = parseInt(req.query.pageSize) || 10;
    const car_number = req.query.car_number; // 可选：按车牌号筛选
    const pay_status = req.query.pay_status; // 可选：按支付状态筛选
    const offset = (pageNum - 1) * pageSize;

    // 条件拼接
    let whereSql = 'WHERE 1=1';
    let params = [];
    if (car_number) {
      whereSql += ' AND car_number LIKE ?';
      params.push(`%${car_number}%`);
    }
    if (pay_status !== undefined && pay_status !== '') {
      whereSql += ' AND pay_status = ?';
      params.push(pay_status);
    }

    // 分页查询
    const [list] = await pool.query(
      `SELECT * FROM parking_records ${whereSql} ORDER BY create_time DESC LIMIT ? OFFSET ?`,
      [...params, pageSize, offset]
    );
    // 总条数
    const [countRes] = await pool.query(
      `SELECT COUNT(*) AS total FROM parking_records ${whereSql}`,
      params
    );
    const total = countRes[0].total;

    res.json({
      code: 200,
      msg: '获取成功',
      data: { list, pageNum, pageSize, total }
    });
  } catch (err) {
    console.error('获取停车记录失败:', err);
    res.json({ code: 500, msg: '服务器错误，获取失败' });
  }
});

module.exports = router;