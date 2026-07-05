const express = require('express');
const router = express.Router();
const pool = require('../config/db');
const authMiddleware = require('../middleware/auth');
const checkRole = require('../middleware/checkRole');

//获取当前业主的家庭信息（同楼栋业主）
router.post('/getFamilyInfo', authMiddleware, async (req, res) => {
    try{
        let buildingRoom = req.body.buildingRoom; // 优先取前端传的
        // 直接从解析后的 Token 中获取用户 ID，无需前端传参
        const ownerId = req.user.id;

        if (!buildingRoom) {
            const [ownerRes] = await pool.execute(`SELECT building_room FROM users WHERE id = ?`, [ownerId]);
            if (ownerRes.length === 0) {
                return res.status(400).json({ msg: '业主不存在' });
            }
            buildingRoom = ownerRes[0].building_room;
        }

        // 如果 buildingRoom 还是空，直接返回空数据
        if (!buildingRoom) {
            return res.json({
                code: 0,
                msg: '获取成功',
                data: { buildingNo: null, memberCount: 0, memberList: [] }
            });
        }
        //获取同楼栋的所有业主（家人）
        const [familyRes] = await pool.execute(`
            SELECT id, username, phone FROM users WHERE building_room = ?
            `,[buildingRoom]);
        res.json({
            code: 0,
            msg: '获取成功',
            data: {
                buildingNo: buildingRoom,
                memberCount: familyRes.length,
                memberList: familyRes
            }
        });
    }catch(err){
        console.log('获取家庭信息失败：',err);
        res.json({ code: -1, msg: '获取失败' });
    }
})

//获取当前楼栋的物业费账单
router.post('/getBuildingBills', authMiddleware, async (req, res) => {
    try{
        let buildingRoom = req.body.buildingRoom; // 优先取前端传的
        // 直接从 Token 获取用户 ID
        const ownerId = req.user.id;
        if (!buildingRoom) {
            const [ownerRes] = await pool.execute(`SELECT building_room FROM users WHERE id = ?`, [ownerId]);
            if (ownerRes.length === 0) {
                return res.status(400).json({ msg: '业主不存在' });
            }
            buildingRoom = ownerRes[0].building_room;
        }

        // 如果 buildingRoom 还是空，直接返回空账单
        if (!buildingRoom) {
            return res.json({
                code: 0,
                msg: '获取成功',
                data: { pendingBills: [], paidBills: [] }
            });
        }
        //获取该楼栋的所有账单（区分待缴/已缴）
        const [billRes] = await pool.execute(`
            SELECT id, building_room, amount, period, deadline, status, 
       payer_name, pay_time, type FROM property_bill WHERE building_room = ?`,[buildingRoom]);
       //格式化账单数据
       const pendingBills = billRes.filter(item => item.status === 0).map(item => ({
         id: item.id,
         type: item.type,
         period: item.period,
         deadline: formatDateTime(item.deadline),
         amount: item.amount,
         status: 0
       }));
       const paidBills = billRes.filter(item => item.status === 1).map(item => ({
            id: item.id,
            type: item.type,
            period: `${item.period} 截止日期：${formatDateTime(item.deadline)}`,
            amount: item.amount,
            status: 1,
            payer: item.payer_name,
            payTime: formatDateTime(item.pay_time)
       }));
       res.json({
        code:0,
        msg: '获取成功',
        data: {
            pendingBills,
            paidBills
        }
       })
    }catch(err){
        console.log('获取物业费账单失败：',err);
        res.json({ code: -1, msg: '获取失败' });
    }
})

// 后端日期格式化函数
function formatDateTime(dateStr) {
  if (!dateStr) return '';
  const date = new Date(dateStr);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${year}-${month}-${day} ${hours}:${minutes}`;
}
// 生成物业费账单的接口（需登录 + 物业权限）
router.post('/generateBill', authMiddleware, checkRole("property"), async (req, res) => {
  try {
    const { building_room, amount, period, deadline, type } = req.body;
    
    // 校验必填参数
    if (!building_room || !amount || !period || !deadline || !type) {
      return res.status(400).json({ msg: '参数不全（楼栋号/金额/周期/截止日期/收费类型不能为空）' });
    }

    // 校验收费类型合法性（可选，避免非法类型）
    const validTypes = ['物业费', '水费', '电费', '停车费'];
    if (!validTypes.includes(type)) {
      return res.status(400).json({ msg: `收费类型不合法，支持的类型：${validTypes.join('、')}` });
    }

    // 校验金额格式
    if (isNaN(Number(amount)) || Number(amount) <= 0) {
      return res.status(400).json({ msg: '金额必须是大于0的数字' });
    }

    // 校验截止日期格式（YYYY-MM-DD）
    const dateReg = /^\d{4}-\d{2}-\d{2}$/;
    if (!dateReg.test(deadline)) {
      return res.status(400).json({ msg: '截止日期格式错误（请传YYYY-MM-DD）' });
    }

    // 检查该楼栋+该周期是否已生成过账单（避免重复生成）
    const [existRes] = await pool.execute(
      'SELECT id FROM property_bill WHERE building_room = ? AND period = ? AND type = ?',
      [building_room, period, type]
    );
    if (existRes.length > 0) {
      return res.status(400).json({ msg: `该楼栋(${building_room})${period}周期的${type}账单已生成，请勿重复操作` });
    }

    // 插入新账单（初始状态为0：待缴）
    const [insertRes] = await pool.execute(
      'INSERT INTO property_bill (building_room, amount, period, deadline, status, type) VALUES (?, ?, ?, ?, ?, ?)',
      [building_room, amount, period, deadline, 0, type]
    );

    res.json({
      msg: '账单生成成功',
      data: {
        billId: insertRes.insertId, // 新生成的账单ID
        building_room,
        type,
        period,
        amount
      }
    });
  } catch (err) {
    console.error('生成账单失败：', err);
    res.status(500).json({ msg: '服务器错误' });
  }
});

router.post('/batchGenerateBill', authMiddleware, checkRole("property"), async (req, res) => {
  try {
    const { bills } = req.body;
    // 校验参数格式
    if (!Array.isArray(bills) || bills.length === 0) {
      return res.status(400).json({ msg: '请传入批量账单数据' });
    }

    // 开启事务（保证原子性）
    await pool.query('START TRANSACTION');
    const successList = [];
    const failList = [];
    // 合法收费类型（和前端/生成接口保持一致）
    const validTypes = ['物业费', '水费', '电费', '停车费'];

    for (const bill of bills) {
      const { building_room, amount, period, deadline, type } = bill;
      // 1. 校验必填参数（新增 type 校验）
      if (!building_room || !amount || !period || !deadline || !type) {
        failList.push({ 
          building_room: building_room || '未知楼栋', 
          reason: '参数不全（楼栋号/金额/周期/截止日期/类型不能为空）' 
        });
        continue;
      }
      // 2. 校验收费类型合法性
      if (!validTypes.includes(type)) {
        failList.push({ 
          building_room, 
          reason: `收费类型不合法，支持：${validTypes.join('、')}` 
        });
        continue;
      }
      // 3. 校验金额格式
      if (isNaN(Number(amount)) || Number(amount) <= 0) {
        failList.push({ 
          building_room, 
          reason: '金额必须是大于0的数字' 
        });
        continue;
      }
      // 4. 校验日期格式
      const dateReg = /^\d{4}-\d{2}-\d{2}$/;
      if (!dateReg.test(deadline)) {
        failList.push({ 
          building_room, 
          reason: '截止日期格式错误（请传YYYY-MM-DD）' 
        });
        continue;
      }
      // 5. 防重复校验（楼栋+周期+类型）
      const [existRes] = await pool.execute(
        'SELECT id FROM property_bill WHERE building_room = ? AND period = ? AND type = ?',
        [building_room, period, type]
      );
      if (existRes.length > 0) {
        failList.push({ 
          building_room, 
          reason: `该楼栋${period}周期的${type}账单已生成` 
        });
        continue;
      }
      // 6. 插入账单
      const [insertRes] = await pool.execute(
        'INSERT INTO property_bill (building_room, amount, period, deadline, status, type) VALUES (?, ?, ?, ?, 0, ?)',
        [building_room, amount, period, deadline, type]
      );
      successList.push({
        building_room,
        type,
        billId: insertRes.insertId
      });
    }

    await pool.query('COMMIT');
    res.json({
      msg: `批量生成完成：成功${successList.length}条，失败${failList.length}条`,
      data: { successList, failList }
    });
  } catch (err) {
    await pool.query('ROLLBACK');
    console.error('批量生成账单失败：', err);
    res.status(500).json({ msg: '服务器错误' });
  }
});

module.exports = router;