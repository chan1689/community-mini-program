const jwt = require('jsonwebtoken');

module.exports = (req, res, next) => {
    // 兼容 Authorization 头的多种写法（空格/大小写）
    const authHeader = req.headers.authorization || req.headers.Authorization;
    let token = '';
    
    if (authHeader) {
        // 处理 "Bearer token" 格式，兼容多余空格/小写bearer
        token = authHeader.replace(/^Bearer\s+/i, '').trim();
    }

    // 返回标准化 code 字段，和前端/登录接口一致
    if (!token) {
        return res.status(401).json({
            code: 401, 
            msg: '没有token，权限不足'
        });
    }

    try {
        // 验证 token（使用环境变量密钥）
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        console.log('解析后的用户信息：', decoded); // 验证解析结果
        
        // 将用户信息挂载到 req 对象，供后续接口使用
        req.user = decoded;
        next(); // 继续执行后续中间件/接口逻辑
    } catch (err) {
        console.error('Token 验证失败：', err); // 查看具体错误原因
        
        // 区分不同 401 错误原因，方便调试
        let errMsg = 'token无效，权限不足';
        if (err.name === 'TokenExpiredError') {
            errMsg = 'token已过期，请重新登录';
        } else if (err.name === 'JsonWebTokenError') {
            errMsg = 'token格式错误或密钥不匹配';
        }

        // 返回标准化错误响应
        res.status(401).json({
            code: 401, 
            msg: errMsg
        });
    }
};