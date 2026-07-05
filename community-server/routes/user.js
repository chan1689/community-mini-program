const express = require('express');
const router = express.Router();
const pool = require('../config/db'); // 引入数据库连接
const bcrypt = require('bcryptjs');
const authMiddleware = require('../middleware/auth');
const checkRole = require('../middleware/checkRole');
const multer = require('multer');
const path = require('path');
const fs = require('fs');


// 📝 更新用户信息接口（POST /api/user/update-info）
// 直接使用通用的 authMiddleware 进行鉴权
router.post('/update-info', authMiddleware, async (req, res) => {
  const connection = await pool.getConnection();
  try {
    // 1. 获取前端传递的参数
    let { building, room, phone, password } = req.body;
    // 2. 从通用中间件挂载的 req.user 中获取用户 ID
    const userId = req.user.id; 

    // 👇 核心：后端格式化楼栋号（双重保障）
    if (building) {
      // 步骤1：去掉所有"栋"字和空格
      let buildingNum = building.toString().replace(/栋/g, '').trim();
      // 步骤2：过滤掉所有非数字字符，只保留数字
      buildingNum = buildingNum.replace(/\D/g, '');
      // 步骤3：拼接成 "X栋" 格式（无有效数字则置空）
      building = buildingNum ? `${buildingNum}栋` : null;
    }

    // 3. 构建更新语句和参数（密码需要加密）
    let updateSql = 'UPDATE users SET building = ?, room = ?, phone = ?';
    const updateParams = [building, room, phone];

    // 如果传递了密码，追加密码更新逻辑
    if (password && password.trim() !== '') {
      const salt = await bcrypt.genSalt(10);
      const hashedPwd = await bcrypt.hash(password, salt);
      updateSql += ', password = ?';
      updateParams.push(hashedPwd);
    }

    // 4. 补充 WHERE 条件（更新指定用户）
    updateSql += ' WHERE id = ?';
    updateParams.push(userId);

    // 5. 执行数据库更新
    const [result] = await connection.execute(updateSql, updateParams);

    if (result.affectedRows === 0) {
      return res.status(404).json({ msg: '用户不存在或信息未变更' });
    }

    // 6. 返回成功响应（返回格式化后的楼栋号）
    res.status(200).json({
      msg: '信息保存成功',
      data: { building, room, phone } // 不返回密码，保护隐私
    });
  } catch (err) {
    console.error('保存用户信息失败:', err);
    res.status(500).json({ msg: '服务器内部错误，请稍后重试' });
  } finally {
    connection.release(); // 释放数据库连接
  }
});

// 确保头像存储目录存在
const avatarDir = path.join(__dirname, '../public/avatars');
if (!fs.existsSync(avatarDir)) {
  fs.mkdirSync(avatarDir, { recursive: true });
}

// 配置 multer 存储
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, avatarDir);
  },
  filename: (req, file, cb) => {
    // 生成唯一文件名
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, `avatar-${uniqueSuffix}${path.extname(file.originalname)}`);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 2 * 1024 * 1024 }, // 限制 2MB
  fileFilter: (req, file, cb) => {
    // 只允许图片格式
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('只允许上传图片'));
    }
  }
});


// 上传头像接口
router.post('/avatar', authMiddleware, upload.single('avatar'), async (req, res) => {
  console.log('收到头像上传请求');
  try {
    // 1. 校验文件是否存在
    if (!req.file) {
      return res.status(400).json({ code: -1, msg: '请选择要上传的头像' });
    }

    // 2. 生成头像的完整访问 URL（根据你的实际部署域名调整）
    const serverDomain = process.env.SERVER_DOMAIN || 'http://localhost:3000';
    const avatarUrl = `${serverDomain}/avatars/${req.file.filename}`;

    // 3. 更新数据库中的用户头像
    const [result] = await pool.query(
      'UPDATE users SET avatar = ? WHERE id = ?',
      [avatarUrl, req.user.id]
    );

    // 4. 检查更新是否成功
    if (result.affectedRows === 0) {
      return res.status(404).json({ code: -1, msg: '用户不存在，更新失败' });
    }

    // 5. 成功响应，返回完整的头像 URL
    res.json({
      code: 0,
      data: { avatarUrl },
      msg: '头像上传成功'
    });
  } catch (err) {
    console.error('头像上传失败:', err);
    res.status(500).json({ code: -1, msg: '头像上传失败，请稍后重试' });
  }
});

// routes/user.js
// 新增业主（注册接口）
router.post('/register', async (req, res) => {
  try {
    let { username, phone, password, building, room, role = 'owner' } = req.body;

    // 核心修复：如果前端没传密码，自动生成默认密码（手机号后6位）
    if (!password) {
      // 确保手机号长度足够，不足6位时用默认值
      password = phone.length >= 6 ? phone.slice(-6) : '123456';
    }

    // 校验参数（已移除对 password 的校验）
    if (!username || !phone || !building || !room) {
      return res.status(400).json({ code: -1, msg: '请填写完整信息' });
    }

    // 检查手机号是否已注册
    const [existingUser] = await pool.query('SELECT id FROM users WHERE phone = ?', [phone]);
    if (existingUser.length > 0) {
      return res.status(400).json({ code: -1, msg: '该手机号已注册' });
    }

    // 加密密码
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    // 插入数据库
    const [result] = await pool.query(
      'INSERT INTO users (username, phone, password, building, room, role) VALUES (?, ?, ?, ?, ?, ?)',
      [username, phone, hashedPassword, building, room, role]
    );

    res.json({
      code: 0,
      msg: '注册成功',
      data: {
        id: result.insertId,
        username,
        phone,
        building,
        room,
        role,
        defaultPassword: password // 返回默认密码，方便管理员告知业主
      }
    });
  } catch (err) {
    console.error('注册失败:', err);
    res.status(500).json({ code: -1, msg: '注册失败' });
  }
});

// routes/user.js
// 物业获取自己负责的业主列表（仅物业角色，带分页+筛选+待缴账单数）
router.get('/list', authMiddleware, checkRole('property'), async (req, res) => {
  try {
    // 1. 获取分页+筛选参数
    const page = parseInt(req.query.page) || 1;
    const size = parseInt(req.query.size) || 10;
    const keyword = req.query.keyword || '';
    const building = req.query.building || '';
    const offset = (page - 1) * size;

    // 2. 构造查询条件（核心：只查自己负责的业主）
    let whereConditions = [
      'role = ?',                  // 只查业主
      'property_id = ?'            // 只查自己负责的（去掉 OR property_id IS NULL，避免看未分配的）
    ];
    const queryParams = ['owner', req.user.id]; // 当前登录物业ID

    // 3. 可选筛选：关键词（姓名/电话/房号）
    if (keyword) {
      whereConditions.push(
        '(username LIKE ? OR phone LIKE ? OR CONCAT(building, room) LIKE ?)'
      );
      queryParams.push(`%${keyword}%`, `%${keyword}%`, `%${keyword}%`);
    }

    // 4. 可选筛选：楼栋
    if (building && building !== '全部楼栋') {
      whereConditions.push('building = ?');
      queryParams.push(building);
    }

    // 5. 拼接 WHERE 子句
    const whereClause = whereConditions.length > 0 
      ? `WHERE ${whereConditions.join(' AND ')}` 
      : '';

    // 6. 查询总数（用于分页）
    const [countResult] = await pool.query(
      `SELECT COUNT(*) AS total FROM users ${whereClause}`,
      queryParams
    );
    const total = countResult[0].total;

    // 7. 查询业主列表（带待缴账单数）
    const [users] = await pool.query(
      `SELECT 
        id, username, phone, building, room, avatar, 
        (SELECT COUNT(*) FROM property_bill 
         WHERE building_room = CONCAT(users.building, users.room) 
         AND status = 0) AS pending_bill_count
       FROM users 
       ${whereClause}
       ORDER BY create_time DESC 
       LIMIT ? OFFSET ?`,
      [...queryParams, size, offset] // 拼接分页参数
    );

    // 8. 返回结果
    res.json({
      code: 200,
      data: {
        list: users,        // 业主列表（带待缴账单数）
        total: total,       // 总数
        totalPage: Math.ceil(total / size) // 总页数（前端可用）
      }
    });
  } catch (err) {
    console.error('物业获取业主列表失败:', err);
    res.status(500).json({ code: 500, msg: '获取业主列表失败' });
  }
});

// 物业更新业主基础信息（仅允许改电话/房号，不能改角色）
router.put('/update', authMiddleware, checkRole('property'), async (req, res) => {
  const { id, phone, building, room } = req.body;
  try {
    // 严格限制可修改字段，避免越权
    await pool.query(
      'UPDATE users SET phone = ?, building = ?, room = ? WHERE id = ? AND role = ?',
      [phone, building, room, id, 'owner'] // 强制限定为业主角色
    );
    res.json({ code: 200, msg: '更新成功' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ code: 500, msg: '更新失败' });
  }
});

// 物业查看业主账单/报修记录（业务级信息）
router.get('/detail/:id', authMiddleware, checkRole('property'), async (req, res) => {
  const { id } = req.params;
  try {
    // 业主基础信息
    const [users] = await pool.query('SELECT id, username, phone, building, room FROM users WHERE id = ?', [id]);
    if (users.length === 0) return res.status(404).json({ code: 404, msg: '业主不存在' });
    
    // 业主账单记录
    const [bills] = await pool.query(
      'SELECT id, amount, type, status, create_time FROM property_bill WHERE building_room = CONCAT(?, ?)',
      [users[0].building, users[0].room]
    );
    
    // 业主报修记录
    const [repairs] = await pool.query(
      'SELECT id, title, content, status, create_time FROM repairs WHERE user_id = ?',
      [id]
    );

    res.json({
      code: 200,
      data: {
        user: users[0],
        bills: bills,
        repairs: repairs
      }
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ code: 500, msg: '获取详情失败' });
  }
});



//获取家庭成员
router.get('/familymembers', authMiddleware, async (req, res) => {
  try{
    const { building_room } = req.query;
    if (!building_room) {
      return res.status(400).json({ code: -1, msg: '缺少building_room参数' });
    }
    const [members] = await pool.query(`
      SELECT id, username, phone, role, avatar FROM users WHERE building_room = ?`,
      [building_room]
    );
    res.json({ code: 0, data: members });

  }catch (err) {
    console.error('获取家庭成员失败:', err);
    res.status(500).json({ code: -1, msg: '获取失败' });
  }
})

module.exports = router;