const express = require('express');
const cors = require('cors');
const path = require('path');

require('dotenv').config();

//导入路由
const adminRouter = require('./routes/admin');
const authRouter = require('./routes/auth');
const repairRouter = require('./routes/repair');
const noticeRouter = require('./routes/notice');
const complaintRouter = require('./routes/complaint');
const userRouter = require('./routes/user');
const billsRouter = require('./routes/bills');
const paymentsRouter = require('./routes/payments');
const communityRouter = require('./routes/community');
const systemRouter = require('./routes/system');
const vehicleRouter = require('./routes/vehicle');
const parkingRouter = require('./routes/parking');

//定义端口
const PORT = process.env.PORT || 3000;
const app = express();



//中间件
app.use(cors()); //解决跨域问题
app.use(express.json());    //解析json格式的请求体
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

//挂载路由
app.use('/api/admin', adminRouter);
app.use('/api/auth', authRouter);
app.use('/api/repair', repairRouter);
app.use('/api/notice', noticeRouter);
app.use('/api/complaint', complaintRouter);
app.use('/api/user', userRouter);
app.use('/api/bills', billsRouter);
app.use('/api/payments', paymentsRouter);
app.use('/avatars', express.static('public/avatars'));
app.use('/api/community', communityRouter);
app.use('/api/system', systemRouter);
app.use('/api/vehicle', vehicleRouter);
app.use('/api/parking', parkingRouter);


//根路由测试
app.get('/', (req, res) => {
    res.send('小区日常管理系统后端服务运行中');
})

//启动服务
app.listen(PORT, () => {
    console.log(`✅ 服务运行在 http://localhost:${process.env.PORT || 3000}`);
})