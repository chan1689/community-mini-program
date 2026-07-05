const express = require('express');
const router = express.Router();
const pool = require('../config/db');
const authMiddleware = require('../middleware/auth');

//缴纳物业费
router.post('/payPropertyBill', authMiddleware, async (req, res) => {
  try {
    const { billId } = req.body;

    // 1. 校验参数
    if (!billId || isNaN(Number(billId))) {
      return res.status(400).json({ code: -1, msg: '账单ID格式错误' });
    }

    // 2. 从 Token 获取当前缴费人的 ID 和姓名
    const payerId = req.user.id;

    // 3. 校验缴费人是否存在
    const [payerRes] = await pool.execute(
      'SELECT username FROM users WHERE id = ?', 
      [payerId]
    );
    if (payerRes.length === 0) {
      return res.status(400).json({ code: -1, msg: '缴费人不存在' });
    }

    // 确保 payerName 有值，避免 undefined
    const payerName = payerRes[0].username || `业主${payerId}`;

    // 4. 校验账单是否存在且状态为待缴（核心：防止重复支付）
    const [billRes] = await pool.execute(
      'SELECT id, status FROM property_bill WHERE id = ?', 
      [billId]
    );
    if (billRes.length === 0) {
      return res.status(400).json({ code: -1, msg: '账单不存在' });
    }
    if (billRes[0].status === 1) {
      return res.status(400).json({ code: -1, msg: '该账单已缴费，无需重复支付' });
    }

    // 5. 更新账单状态（同步支付人信息+支付时间+状态）
    const [updateRes] = await pool.execute(
      `UPDATE property_bill 
       SET status = 1, 
           payer_id = ?, 
           payer_name = ?, 
           pay_time = CURRENT_TIMESTAMP 
       WHERE id = ?`,
      [payerId, payerName, billId]
    );

    // 6. 校验更新是否成功
    if (updateRes.affectedRows === 0) {
      return res.status(500).json({ code: -1, msg: '账单更新失败，请重试' });
    }

    // 7. 缴费成功响应
    res.status(200).json({ code: 0, msg: '缴费成功' });

  } catch (err) {
    console.error('缴费失败：', err);
    // 服务器错误返回500状态码，符合HTTP规范
    res.status(500).json({ code: -1, msg: '服务器错误' });
  }
});

module.exports = router;