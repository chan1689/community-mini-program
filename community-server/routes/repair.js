const express = require('express');
const router = express.Router();
const pool = require('../config/db');
const auth = require('../middleware/auth');
const checkRole = require('../middleware/checkRole');
const multer = require('multer');
const path = require('path');
const { getGlobalConfig } = require('../config/config');

//获取我的报修记录
router.get('/list',auth, async (req, res) => {
    try{
      // 1. 从全局配置读取分页条数（兜底默认10条）
        const pageSize = parseInt(await getGlobalConfig('page_size')) || 10;
        // 2. 获取前端传的页码，默认第1页
        const pageNum = parseInt(req.query.pageNum) || 1;
        // 3. 计算分页偏移量
        const offset = (pageNum - 1) * pageSize;
        console.log('pageNum =', pageNum);
        console.log('pageSize =', pageSize);
        console.log('offset =', offset);

        const [repairs] = await pool.query(`
      SELECT r.*, u.username AS username
      FROM repairs r
      JOIN users u ON r.user_id = u.id
      WHERE r.user_id = ?
      ORDER BY r.create_time DESC
      LIMIT ? OFFSET ?
    `, [req.user.id, pageSize, offset]);
    // 查询总条数
        const [totalRow] = await pool.query(`
      SELECT COUNT(*) AS total
      FROM repairs
      WHERE user_id = ?
    `, [req.user.id]);
        const total = totalRow[0].total;
    // 格式化时间
    const list = repairs.map(item => {
      // 解析图片字段
      let images = [];
      if (item.images) {
        try {
          images = JSON.parse(item.images);
        } catch (e) {
          images = [];
        }
      }
      return {
        ...item,
        images, // 把解析后的图片数组返回给前端
        create_time: new Date(item.create_time).toLocaleString('zh-CN', {
          year: 'numeric',
          month: '2-digit',
          day: '2-digit',
          hour: '2-digit',
          minute: '2-digit'
        })
      };
    });
        res.json({
          msg:'获取成功', 
          data:{
            list,
            pageNum,    // 当前页码
            pageSize,   // 每页条数（全局配置的值）
            total       // 总记录数
          }});
    }catch (err){
        console.error('获取工单列表失败',err);
        res.status(500).json({msg:'服务器错误,请稍后重试'});
    }
});

//获取报修详情
router.get('/detail/:id', auth, async (req, res) => {
   try{
    const { id } = req.params;
    const [rows] = await pool.query(`
        SELECT r.*, u.username AS username, r.handle_remark FROM 
        repairs r JOIN users u ON 
        r.user_id = u.id WHERE r.id = ?`,[id]);
        if(rows.length === 0){
            return res.status(404).json({msg:'未找到报修信息'});
        }
        const formattedData = formatRepairList(rows)[0];
        // 打印日志，确认返回的数据
        res.json({
          success: true,
          data: formattedData
        })
   }catch(err){
        console.error(err);
       res.status(500).json({msg: '服务器错误'});
   }
});

//提交报修
router.post('/add',auth, async (req, res) => {
    try{
        const { title, content, phone, images } = req.body;
        const userId = req.user.id;
        await pool.query(
            'INSERT INTO repairs (user_id, title, content, phone, status, create_time, images) VALUES (?, ?, ?, ?, "待处理", NOW(), ?)',
            [userId, title, content, phone, images ? JSON.stringify(images) : null]
        );
        res.json({
            success: true,
            msg:'报修提交成功'
        });
    }catch (err){
        console.error(err);
        res.status(500).json({msg:'服务器错误'});
    }
});

//物业端：获取所有待处理工单
router.get('/property/list', auth, checkRole('property'), async (req, res) => {
    try{
        const [repairs] = await pool.query(`
            SELECT r.*, u.username AS username
            FROM repairs r JOIN  users u ON r.user_id = u.id
            WHERE r.status = '待处理' ORDER BY  r.create_time DESC`);
        const list = formatRepairList(repairs);
        res.json({msg:'获取工单列表成功', data: list});
    }catch (err){
        console.error('获取工单列表失败',err);
        res.status(500).json({msg:'服务器错误,请稍后重试'});
    }
});

//物业端获取所有工单
router.get('/property/all', auth, checkRole('property'), async (req, res) => {
    try{
        const [repairs] = await pool.query(`
            SELECT r.*, u.username AS username
            FROM repairs r JOIN users u ON r.user_id = u.id ORDER BY r.create_time DESC`);
        const list = formatRepairList(repairs);
        res.json({msg:'获取工单列表成功', data: list});
    }catch (err){
        console.error('获取工单列表失败',err);
        res.status(500).json({msg:'服务器错误,请稍后重试'});
    }
})

// 物业端获取报修详情
router.get('/property/detail/:id', auth, checkRole('property'), async (req, res) => {
  try {
    const { id } = req.params;
    const [rows] = await pool.query(
      `SELECT * FROM repairs WHERE id = ?`,
      [id]
    );
    if (rows.length === 0) {
      return res.status(404).json({ msg: '报修记录不存在' });
    }
    const formattedData = formatRepairList(rows)[0];
    res.json({
      success: true,
      data: formattedData,
    })
  } catch (err) {
    console.error('获取工单详情失败',err);
    res.status(500).json({ msg: '服务器错误' });
  }
});

//物业处理报修
router.put('/property/handle/:id', auth, checkRole('property'), async (req, res) => {
    try{
        const {id} = req.params;
        const { status, handleRemark, handleImages } = req.body;
        //校验必要参数
        if (!status) {
        return res.status(400).json({ msg: '请选择工单处理状态' });
        }
        if (!handleRemark?.trim()) {
        return res.status(400).json({ msg: '处理备注不能为空，请填写处理说明' });
        }
        //校验状态是否合法
        const allowedStatus = ['处理中', '已完成'];
        if(!allowedStatus.includes(status)){
            return res.status(400).json({msg:`状态只能是${allowedStatus.join('或')}`});
        }
        //检查工单是否存在
        const [rows] = await pool.query('SELECT * FROM repairs WHERE id = ?', [id]);
        if(rows.length === 0){
            return res.status(404).json({msg:'工单不存在'});
        }

        //检查工单是否已被处理
        const existingStatus = rows[0].status;
        const allowedTransition = {
            '待处理': ['处理中','已完成'],
            '处理中': ['已完成'],
        };
        // 校验当前状态是否在规则中
        if (!allowedTransition.hasOwnProperty(existingStatus)) {
        return res.status(400).json({ 
            msg: `工单当前状态为【${existingStatus}】，不支持任何状态修改` 
        });
        }

        // 校验目标状态是否允许转换
        const allowTargetStatus = allowedTransition[existingStatus];
        if (!allowTargetStatus.includes(status)) {
        return res.status(400).json({ 
            msg: `工单当前状态为【${existingStatus}】，仅可转换为：${
            allowTargetStatus.length > 0 ? allowTargetStatus.join('、') : '无'
            }` 
        });
        }
        // 格式化处理结果图片并定义 handleImagesStr
        let formattedHandleImages = [];
        if (handleImages) {
            try {
                // 兼容前端传数组/JSON字符串
                if (typeof handleImages === 'string') {
                    formattedHandleImages = JSON.parse(handleImages);
                } else if (Array.isArray(handleImages)) {
                    formattedHandleImages = handleImages;
                }
                // 过滤空图片地址，避免脏数据
                formattedHandleImages = formattedHandleImages.filter(img => img?.trim());
            } catch (e) {
                // 解析失败则置为空数组
                formattedHandleImages = [];
            }
        }
        // 转为JSON字符串存入数据库
        const handleImagesStr = JSON.stringify(formattedHandleImages);

        //更新工单状态和处理备注
        await pool.query(
            'UPDATE repairs SET status = ?, handle_remark = ?, handle_images = ?, update_time = NOW() WHERE id = ?',
      [status, handleRemark.trim(), handleImagesStr,id]
        );

        // 获取更新后的工单详情并格式化
        // 重新查询数据
        const [newRows] = await pool.query('SELECT * FROM repairs WHERE id = ?', [id]);
        if (newRows.length === 0) {
            return res.status(404).json({ msg: '更新后的工单不存在' });
        }
        
        // 调用你现有的格式化函数（注意：函数需暴露为全局或模块内函数）
        const formattedData = formatRepairList(newRows)[0]; // 因为是数组，取第一个
        res.json({
            success: true,
            msg:'工单处理成功',
            data: formattedData
        })
    }catch (err){
        console.error(`处理工单ID:${req.params.id}失败：`, err); // 打印工单ID
        res.status(500).json({ 
        msg: '服务器内部错误，工单处理失败',
        error: process.env.NODE_ENV === 'development' ? err.message : '' // 开发环境返回具体错误
        });
    }
})

// 公共格式化函数：解析图片和时间
function formatRepairList(rows) {
  return rows.map(item => {
    let images = [];
    if (item.images) {
      try {
        images = JSON.parse(item.images);
        // 补全报修图片 URL（如果需要）
        images = images.map(img => img.startsWith('http') ? img : `http://localhost:3000/repairupload/${img}`);
      } catch (e) {
        images = [];
      }
    }
    // 解析处理结果图片
    let handle_images = [];
    if (item.handle_images) {
      try {
        handle_images = JSON.parse(item.handle_images);
        // 补全处理结果图片 URL
        handle_images = handle_images.map(img => img.startsWith('http') ? img : `http://localhost:3000/repairdone/${img}`);
      } catch (e) {
        handle_images = [];
      }
    }
    // 格式化时间
    const create_time = item.create_time ? new Date(item.create_time).toLocaleString('zh-CN', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit'
      })
      : '';
    const update_time = item.update_time ? new Date(item.update_time).toLocaleString('zh-CN', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit'
      })
    : '';
    return {
      ...item,
      images,
      handle_images,
      create_time,
      update_time
    };
  });
}

//报修图片上传
//配置multer存储
const pictureDir = path.join(__dirname, '../public/repairupload');
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, pictureDir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    const filename = Date.now() + '-' + Math.random().toString(36).substr(2, 9) + ext;
    cb(null, filename);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 限制 5MB
  fileFilter: (req, file, cb) => {
      const types = /jpeg|jpg|png|gif/;
      const ext = types.test(path.extname(file.originalname).toLowerCase());
      const mimeType = types.test(file.mimetype);
      if (ext && mimeType) {
          return cb(null, true);
      }else{
        cb(new Error('仅支持 jpg/jpeg/png/gif 格式图片'));
      }
  }
});

// 处理结果图片存储配置
const donePictureDir = path.join(__dirname, '../public/repairdone');
const doneStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, donePictureDir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    const filename = Date.now() + '-' + Math.random().toString(36).substr(2, 9) + ext;
    cb(null, filename);
  }
});

const doneUpload = multer({
  storage: doneStorage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 限制 5MB
  fileFilter: (req, file, cb) => {
    const types = /jpeg|jpg|png|gif/;
    const ext = types.test(path.extname(file.originalname).toLowerCase());
    const mimeType = types.test(file.mimetype);
    if (ext && mimeType) {
      return cb(null, true);
    } else {
      cb(new Error('仅支持 jpg/jpeg/png/gif 格式图片'));
    }
  }
});

//图片上传接口
router.post('/uploadImage', upload.single('image'),(req, res) => {
    if(!req.file){
        return res.status(400).json({msg:'未上传图片'});
    }
    //返回可访问的URL
    const imageUrl = `http://localhost:3000/repairupload/${req.file.filename}`;
    res.json({
        success: true,
        imageUrl
    });
});

// 处理结果图片上传接口
router.post('/uploadDoneImage', doneUpload.single('image'), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ msg: '未上传图片' });
  }
  // 返回可访问的URL
  const imageUrl = `http://localhost:3000/repairdone/${req.file.filename}`;
  res.json({
    success: true,
    imageUrl
  });
});

// 报修数据统计（仅管理员/物业可访问）
router.get('/stats', auth, async (req, res) => {
  try {
    // 1. 整体概况统计
    const [totalStats] = await pool.query(`
      SELECT 
        COUNT(*) AS total,
        SUM(CASE WHEN status = '已完成' THEN 1 ELSE 0 END) AS completed,
        SUM(CASE WHEN status = '处理中' THEN 1 ELSE 0 END) AS processing,
        SUM(CASE WHEN status = '待处理' THEN 1 ELSE 0 END) AS pending,
        SUM(CASE WHEN status = '待处理' AND create_time < DATE_SUB(NOW(), INTERVAL 3 DAY) THEN 1 ELSE 0 END) AS overdue,
        ROUND(AVG(TIMESTAMPDIFF(HOUR, create_time, update_time)), 1) AS avg_process_hours
      FROM repairs
    `);

    // 处理空值（避免NaN）
    const stats = {
      total: totalStats[0].total || 0,
      completed: totalStats[0].completed || 0,
      processing: totalStats[0].processing || 0,
      pending: totalStats[0].pending || 0,
      overdue: totalStats[0].overdue || 0,
      avg_process_hours: totalStats[0].avg_process_hours || 0
    };

    // 2. 状态分布（计算百分比）
    const total = stats.total;
    const statusChart = {
      completed: total ? Math.round((stats.completed / total) * 100) : 0,
      processing: total ? Math.round((stats.processing / total) * 100) : 0,
      pending: total ? Math.round((stats.pending / total) * 100) : 0
    };

    // 3. 近6个月报修趋势
    const [trendData] = await pool.query(`
      SELECT 
        MONTH(create_time) AS month,
        COUNT(*) AS count
      FROM repairs
      WHERE create_time >= DATE_SUB(NOW(), INTERVAL 6 MONTH)
      GROUP BY MONTH(create_time)
      ORDER BY month
    `);

    // 补全缺失的月份（比如某月份无报修）
    const fullTrendData = [];
    const currentMonth = new Date().getMonth() + 1;
    for (let i = currentMonth - 5; i <= currentMonth; i++) {
      const month = i > 12 ? i - 12 : i;
      const findItem = trendData.find(item => item.month === month);
      fullTrendData.push({
        month: month,
        count: findItem ? findItem.count : 0
      });
    }

    // 4. 报修类型分布
    const [typeData] = await pool.query(`
      SELECT 
        title,
        COUNT(*) AS count
      FROM repairs
      GROUP BY title
      ORDER BY count DESC
      LIMIT 5
    `);

    res.json({
      code: 200,
      data: {
        stats,
        statusChart,
        trendData: fullTrendData,
        typeData
      }
    });
  } catch (err) {
    console.error('获取报修统计失败:', err);
    res.status(500).json({ code: 500, msg: '获取统计数据失败' });
  }
});


module.exports = router;