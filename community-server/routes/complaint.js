const express = require('express');
const router = express.Router();
const pool = require('../config/db');
const auth = require('../middleware/auth');
const checkRole = require('../middleware/checkRole');
const { getGlobalConfig } = require('../config/config');

//投诉申请
router.post('/add', auth, async (req, res) => {
    try{
        const { title, content, phone } = req.body;
        const userId = req.user.id; //从token中获取当前用户ID
        //插入数据库
        const [result] = await pool.query(`
            INSERT INTO complaints (user_id, title, content, phone, create_time)
            VALUES (?, ?, ?, ?, NOW())`, [userId, title, content, phone]);
        res.json({
            msg: '投诉申请成功',
            data: {
                id: result.insertId
            }
        });
    }catch (err) {
        console.log('投诉申请失败',err);
        res.status(500).json({
            msg: '服务器错误，投诉申请失败'
        });
    }
})

//业主端获取自己的投诉列表
router.get('/my/list', auth, async (req, res) => {
    try{
        // 1. 从全局配置读取分页条数
        const pageSize = parseInt(await getGlobalConfig('page_size')) || 10;
        // 2. 获取前端传的页码
        const pageNum = parseInt(req.query.pageNum) || 1;
        // 3. 计算分页偏移量
        const offset = (pageNum - 1) * pageSize;

        console.log('投诉列表分页参数：', { pageNum, pageSize, offset });
        const [records] = await pool.query(`
            SELECT * FROM complaints WHERE user_id = ?
            ORDER BY create_time DESC LIMIT ? OFFSET ?`,[req.user.id, pageSize, offset]);
        // 5. 查询总条数
        const [totalRow] = await pool.query(`
        SELECT COUNT(*) AS total FROM complaints 
        WHERE user_id = ?
        `, [req.user.id]);
        const total = totalRow[0].total;
        const list = records.map(item => ({
            ...item,
            create_time: new Date(item.create_time).toLocaleString('zh-CN',{
                year: 'numeric',
                month: '2-digit',
                day: '2-digit',
                hour: '2-digit',
                minute: '2-digit'
            })
        }));
        res.json({
            msg: '获取投诉列表成功',
            data: {
                list,
                pageNum,
                pageSize,
                total
            }
        })
    }catch (err) {
        console.log('获取投诉列表失败',err);
        res.status(500).json({
            msg: '服务器错误，获取投诉列表失败'
        });
    }
})

//物业端获取所有投诉列表
router.get('/property/list', auth, checkRole('property'), async (req, res) => {
    try{
        const [complaints] = await pool.query(`
            SELECT c.*, u.username 
            FROM complaints c JOIN users u ON c.user_id = u.id
            ORDER BY c.create_time DESC`);
        const list = complaints.map(item => ({
            ...item,
            create_time: new Date(item.create_time).toLocaleString('zh-CN',{
                year: 'numeric',
                month: '2-digit',
                day: '2-digit',
                hour: '2-digit',
                minute: '2-digit'
            })
        }));
        res.json({
            msg: '获取投诉列表成功',
            data: list
        })
    }catch (err) {
        console.log('获取投诉列表失败',err);
        res.status(500).json({
            msg: '服务器错误，获取投诉列表失败'
        });
    }
});

// 处理投诉
router.put('/handle/:id', auth, checkRole('property'), async (req, res) => {
  try {
    const { id } = req.params;
    const { handle_remark, status } = req.body;

    await pool.query(
      `UPDATE complaints 
       SET handle_remark = ?, status = ?, update_time = NOW()
       WHERE id = ?`,
      [handle_remark, status, id]
    );

    res.json({ msg: '投诉处理成功' });
  } catch (err) {
    console.error('处理投诉失败:', err);
    res.status(500).json({ msg: '服务器错误，处理投诉失败' });
  }
});

module.exports = router;