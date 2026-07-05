const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const pool = require('../config/db');
const axios = require('axios');
const smsService = require('../utils/smsService');
const auth = require('../middleware/auth');
const checkRole = require('../middleware/checkRole');

const wxConfig = {
  appId: 'wx06f23a2af8f4300c',
  appSecret: '679d9292ce5ea532e15f4d039ac08887'
};

// 登录接口（合并用户+关联微信信息+update_time字段）
router.post('/login', async (req, res) => {
  try {
    const { phone, password } = req.body;

    // 1. 校验请求参数完整性
    if (!phone || !password) {
      return res.status(400).json({ msg: '手机号和密码不能为空' });
    }

    // 2. 查找用户（关键：查询包含微信openid的完整信息，确保关联微信用户）
    const [users] = await pool.query(
      // 新增wechat_openid字段查询，获取微信关联信息
      'SELECT id, username, phone, password, building, room, role, avatar, status, wechat_openid FROM users WHERE phone = ?', 
      [phone]
    );
    
    // 手机号未注册
    if (users.length === 0) {
      return res.status(400).json({ 
        code: 400,
        msg: '该手机号未注册' 
      });
    }
    const user = users[0];

    // 校验账号是否被禁用
    if (user.status === 0) {
      return res.status(403).json({ 
        code: 403,
        msg: '该账户已被禁用，请联系管理员' 
      });
    }

    // 3. 验证密码
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(400).json({ 
        code: 400,
        msg: '密码错误' 
      });
    }

    // 4. 更新update_time（记录最后登录时间）
    await pool.query(
      'UPDATE users SET update_time = NOW() WHERE id = ?',
      [user.id]
    );

    // 5. 生成 JWT Token
    const token = jwt.sign(
      {
        id: user.id,          // 此时id为合并后的9（微信用户）
        role: user.role
      },
      process.env.JWT_SECRET,
      {
        expiresIn: '7d',
        algorithm: 'HS256' 
      }
    );

    // 检测业主是否有待缴账单（逻辑不变）
    let hasPendingBill = false;
    if (user.role === 'owner' && user.building && user.room) {
      const buildingRoom = `${user.building}${user.room}`;
      const [pendingBills] = await pool.query(
        'SELECT id FROM property_bill WHERE building_room = ? AND status = 0 LIMIT 1',
        [buildingRoom]
      );
      hasPendingBill = pendingBills.length > 0;
    }

    // 6. 返回标准化响应（包含微信关联信息，前端显示微信用户的昵称/头像）
    res.status(200).json({
      code: 200,
      msg: '登录成功',
      token,
      user: {
        id: user.id,
        username: user.username,  // 显示微信用户的昵称「圞圞圝圝圞圞」
        phone: user.phone,
        building: user.building,
        room: user.room,
        role: user.role,
        avatar: user.avatar || '', // 显示微信用户的头像
        wechat_openid: user.wechat_openid // 可选：返回微信openid，便于前端关联
      },
      hasPendingBill
    });
  } catch (err) {
    console.error('登录接口异常:', err);
    res.status(500).json({ 
      code: 500,
      msg: '服务器错误，请稍后再试' 
    });
  }
});

// 微信快捷登录（精简版：核心逻辑保留，冗余代码/注释移除）
router.post('/wechat-login', async (req, res) => {
  try {
    const { code, avatarUrl, nickName, phone } = req.body;
    const { appId, appSecret } = wxConfig;
    
    // 基础参数校验
    if (!code) return res.status(400).json({ code: 400, msg: '微信登录凭证不能为空' });
    if (!nickName || !avatarUrl) return res.status(400).json({ code: 400, msg: '昵称和头像不能为空' });

    // 获取微信openid
    const wxRes = await axios.get('https://api.weixin.qq.com/sns/jscode2session', {
      params: { appid: appId, secret: appSecret, js_code: code, grant_type: 'authorization_code' },
      timeout: 8000
    });
    const { openid, errcode, errmsg } = wxRes.data;
    if (errcode || !openid) return res.status(400).json({ code: 400, msg: `微信授权失败：${errmsg || '未获取到用户标识'}` });

    let user;
    // 1. 优先通过openid查询已有微信用户
    const [openidUsers] = await pool.query('SELECT * FROM users WHERE wechat_openid = ?', [openid]);
    if (openidUsers.length > 0) {
      user = openidUsers[0];
      await pool.query('UPDATE users SET username = ?, avatar = ?, update_time = NOW() WHERE id = ?', [nickName, avatarUrl, user.id]);
    } 
    // 2. 无微信用户但有手机号：合并/新建手机号用户
    else if (phone) {
      const [phoneUsers] = await pool.query('SELECT * FROM users WHERE phone = ?', [phone]);
      if (phoneUsers.length > 0) {
        user = phoneUsers[0];
        await pool.query('UPDATE users SET username = ?, avatar = ?, wechat_openid = ?, update_time = NOW() WHERE id = ?', [nickName, avatarUrl, openid, user.id]);
      } else {
        // 手机号未注册：新建用户（phone字段赋值）
        const [result] = await pool.query(
          `INSERT INTO users (username, phone, password, avatar, wechat_openid, role, status, create_time, update_time) 
           VALUES (?, ?, '', ?, ?, 'owner', 1, NOW(), NOW())`,
          [nickName, phone, avatarUrl, openid]
        );
        const [newUsers] = await pool.query('SELECT * FROM users WHERE id = ?', [result.insertId]);
        user = newUsers[0];
      }
    } 
    // 3. 无微信用户且无手机号：新建纯微信用户（phone设为NULL，避免空字符串冲突）
    else {
      const [result] = await pool.query(
        `INSERT INTO users (username, phone, password, avatar, wechat_openid, role, status, create_time, update_time) 
         VALUES (?, NULL, '', ?, ?, 'owner', 1, NOW(), NOW())`,
        [nickName, avatarUrl, openid]
      );
      const [newUsers] = await pool.query('SELECT * FROM users WHERE id = ?', [result.insertId]);
      user = newUsers[0];
    }

    // 重新查询最新用户信息（确保更新后的数据一致）
    const [finalUsers] = await pool.query('SELECT * FROM users WHERE id = ?', [user.id]);
    user = finalUsers[0];

    // 账号禁用校验
    if (user.status === 0) return res.status(403).json({ code: 403, msg: '该账户已被禁用，请联系管理员' });

    // 生成JWT Token
    const token = jwt.sign({ id: user.id, role: user.role }, process.env.JWT_SECRET, { expiresIn: '7d', algorithm: 'HS256' });

    // 检测待缴账单
    let hasPendingBill = false;
    if (user.role === 'owner' && user.building && user.room) {
      const [pendingBills] = await pool.query('SELECT id FROM property_bill WHERE building_room = ? AND status = 0 LIMIT 1', [`${user.building}${user.room}`]);
      hasPendingBill = pendingBills.length > 0;
    }

    // 响应结果（移除冗余的data嵌套，保留核心字段即可）
    res.status(200).json({
      code: 200,
      msg: '微信登录成功',
      token,
      user: {
        id: user.id,
        username: user.username,
        phone: user.phone || '',
        building: user.building || '',
        room: user.room || '',
        role: user.role,
        avatar: user.avatar || ''
      },
      hasPendingBill
    });
  } catch (err) {
    console.error('微信登录失败:', err);
    res.status(500).json({ code: 500, msg: '服务器错误，微信登录失败' });
  }
});

// 发送重置验证码（模拟短信）
router.post('/sendResetCode', async (req, res) => {
  try{
    // 校验参数
    const { phone } = req.body;
    if (!phone) {
      return res.status(400).json({ msg: '请输入手机号' });
    }
    //校验手机号是否已注册的业主
    const [userRes] = await pool.query(`
      SELECT id FROM users WHERE phone = ? AND role = "owner"`,[phone]);
    if (userRes.length === 0) {
      return res.status(400).json({ msg: '该手机号未注册' });
    }
    // 生成6位随机验证码
    const code = Math.floor(100000 + Math.random() * 900000).toString();
    console.log('✅ 重置密码验证码（手机号：' + phone + '）：', code);
    //存储验证码到数据库（覆盖原有验证码）
    await pool.query(`
      REPLACE INTO verify_codes (phone, code, create_time) VALUES (?, ?, NOW())`,
      [phone, code]);
    // 返回提示
    res.json({
      msg:'验证码已发送（请查看后端控制台获取验证码），5分钟内有效'
    })
  }catch (err) {
    console.error('发送验证码失败：',err);
    res.status(500).json({ msg: '服务器错误' });
  }
})

// 验证验证码并重置密码
router.post('/resetPassword', async (req, res) => {
  try{
    const { phone, code, newPassword } = req.body;
    if (!phone || !code || !newPassword) {
      return res.status(400).json({ msg: '手机号、验证码、新密码不能为空' });
    }
    // 校验密码强度
    if(newPassword.length < 6) {
      return res.status(400).json({ msg: '新密码长度不能小于6位' });
    }
    // 校验验证码（5分钟有效）
    const [codeRes] = await pool.query(`
      SELECT code FROM verify_codes WHERE 
      phone = ? AND code = ? AND TIMESTAMPDIFF(MINUTE, create_time, NOW()) <= 5`,
      [phone, code]
    );
    if (codeRes.length === 0) {
      return res.status(400).json({ msg: '验证码错误或已过期' });
    }
    // 加密新密码
    const salt = await bcrypt.genSalt(10);
    const hashPassword = await bcrypt.hash(newPassword, salt);
    await pool.query(
      'UPDATE users SET password = ? WHERE phone = ? AND role = "owner"',
      [hashPassword, phone]
    );
    // 删除已使用的验证码
    await pool.query('DELETE FROM verify_codes WHERE phone = ?', [phone]);
    res.json({ msg: '密码重置成功，请使用新密码登录' });
  }catch (err) {
    console.error('重置密码失效：',err);
    res.status(500).json({ msg: '服务器错误' });
  }
})

//物业端人工重置业主密码
router.post('/adminResetPassword', auth, checkRole('property'), async (req, res) => {
  try{
    const { phone, newPassword } = req.body;
    //校验参数
    if (!phone || !newPassword) {
      return res.status(400).json({ msg: '业主手机号、新密码不能为空' });
    }
    //校验业主是否存在
    const [userRes] = await pool.query(`
      SELECT id FROM users WHERE phone = ? AND role = "owner"`,
      [phone]);
    if (userRes.length === 0) {
      return res.status(400).json({ msg: '该手机号不存在' });
    }
    //加密新密码
    const salt = await bcrypt.genSalt(10);  
    const hashPassword = await bcrypt.hash(newPassword, salt);
    //更新密码
    await pool.query(`
      UPDATE users SET password = ? WHERE phone = ? AND role = "owner"`,
    [hashPassword, phone]);
    res.json({ msg: '业主密码重置成功，请将新密码及时告知业主' });
  }catch (err) {
    console.error('重置密码失效：',err);
    res.status(500).json({ msg: '服务器错误，重置失败' });
  }
})

module.exports = router;