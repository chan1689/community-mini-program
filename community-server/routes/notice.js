const express = require('express');
const router = express.Router();
const pool = require('../config/db');
const auth = require('../middleware/auth');
const checkRole = require('../middleware/checkRole');
const { getGlobalConfig } = require('../config/config');

//获取公告列表
router.get('/list', auth, async (req, res) => {
    try {
        // 1. 从全局配置读取分页条数（兜底默认10条）
        const pageSize = parseInt(await getGlobalConfig('page_size')) || 10;
        // 2. 获取前端传的页码，默认第1页
        const pageNum = parseInt(req.query.pageNum) || 1;
        // 3. 计算分页偏移量
        const offset = (pageNum - 1) * pageSize;
        console.log('pageNum =', pageNum);
        console.log('pageSize =', pageSize);
        console.log('offset =', offset);

        const [notices] = await pool.query(`
      SELECT n.*, u.username AS publisher 
      FROM notices n 
      JOIN users u ON n.user_id = u.id 
      ORDER BY n.create_time DESC
      LIMIT ? OFFSET ?
    `,[pageSize, offset]);
    // 查询总条数
        const [totalRow] = await pool.query(`
      SELECT COUNT(*) AS total
      FROM notices
    `);
        const total = totalRow[0].total;
    // 格式化时间并返回
    const list = notices.map(item => ({
      ...item,
      create_time: new Date(item.create_time).toLocaleString()
    }));
        res.json({
            msg:'获取成功', 
            list,
            pageNum,    // 当前页码
            pageSize,   // 每页条数（全局配置的值）
            total       // 总记录数
        });
    }catch (err) {
        console.log(err);
        res.status(500).json({msg: '服务器错误'})
    }
});

//发布公告
router.post('/publish', auth, checkRole('property'), async (req, res) => {
    try {
        // 1. 接收并校验请求参数
        const { title, content } = req.body;
        if (!title?.trim() || !content?.trim()) {
        return res.status(400).json({ msg: '标题和内容不能为空' });
        }

        // 2. 插入数据库，自动记录发布人（从 token 中获取的当前用户 ID）
        const [result] = await pool.query(
        'INSERT INTO notices (user_id, title, content) VALUES (?, ?, ?)',
        [req.user.id, title.trim(), content.trim()]
        );

        const noticeId = result.insertId;

        // ========== 新增：公告推送开关判断逻辑 ==========
        // 读取全局配置中的公告推送开关
        const [globalConfigRows] = await pool.query(
            'SELECT notice_push FROM global_config WHERE id = 1'
        );
        // 兜底默认值：1=开启推送
        const noticePush = globalConfigRows[0]?.notice_push ?? 1;

        let pushStatus = '未推送';
        if (noticePush === 1) {
            // 模拟推送（毕设演示用，打印日志即可）
            console.log(`\n【物业公告推送】✅ 标题：${title}`);
            console.log(`发布人ID：${req.user.id} | 公告ID：${noticeId}`);
            console.log(`状态：已向所有业主推送（模拟）\n`);
            pushStatus = '已推送';
        } else {
            console.log(`\n【物业公告推送】❌ 标题：${title}`);
            console.log(`状态：推送开关关闭，未推送\n`);
            pushStatus = '未推送';
        }
        // 3. 返回成功信息及新增公告的 ID
        res.status(201).json({ 
            msg: '公告发布成功', 
            id: noticeId,
            pushStatus: pushStatus // 新增：告诉前端推送状态
    });
    }catch (err) {
        console.log(err);
        res.status(500).json({msg: '服务器错误'})
    }
})

//更新公告保持发布人不变
router.put('/update/:id', auth, checkRole('property'), async (req, res) => {
    try {
        const { id } = req.params;
        const { title, content } = req.body;
        if (!title?.trim() || !content?.trim()) {
            return res.status(400).json({ msg: '标题和内容不能为空' });
        }
        await pool.query(
            'UPDATE notices SET title = ?, content = ? WHERE id = ?',
            [title.trim(), content.trim(), id]
        );
        res.json({ msg: '公告更新成功' });
    }catch (err) {
        console.log(err);
        res.status(500).json({msg: '服务器错误'})
    }
})

//删除公告
router.delete('/delete/:id', auth, checkRole('property'), async (req, res) => {
    try{
        const { id } = req.params;
        //查询公告是否存在
        const notice = await pool.query('SELECT * FROM notices WHERE id = ?', [id]);
        if (notice.length === 0) {
            return res.status(404).json({ msg: '公告不存在' });
        }
        //删除公告
        await pool.query('DELETE FROM notices WHERE id = ?', [id]);
        res.json({ msg: '公告删除成功' });
    }catch (err) {
        console.log(err);
        res.status(500).json({msg: '服务器错误'})
    }
})

module.exports = router;