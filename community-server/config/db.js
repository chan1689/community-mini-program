const mysql = require('mysql2/promise');
require('dotenv').config();

const pool =mysql.createPool({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
    charset: 'utf8mb4'
});

//测试连接
(async () => {
    try{
        const connection = await pool.getConnection();
        console.log('数据库连接成功');
        connection.release();
    }catch (err){
        console.error('数据库连接失败', err.message);
    }
    
})();

module.exports = pool;