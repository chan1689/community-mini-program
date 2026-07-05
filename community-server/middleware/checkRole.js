module.exports = (requiredRole) => {
  return (req, res, next) => {
    // 1. 先判断是否已登录（是否有用户信息）
    if (!req.user) {
      return res.status(401).json({ code: 401, msg: '请先登录' });
    }

    // 2. 支持传入单个角色或多个角色数组
    const roles = Array.isArray(requiredRole) ? requiredRole : [requiredRole];
    
    // 3. 检查当前用户角色是否在允许列表中
    if (!roles.includes(req.user.role)) {
      // 生成友好提示文字
      const roleTextMap = {
        owner: '业主',
        property: '物业',
        admin: '系统管理员'
      };
      const allowedText = roles.map(r => roleTextMap[r] || r).join('或');
      
      return res.status(403).json({
        code: 403,
        msg: `权限不足，仅${allowedText}可执行此操作`
      });
    }

    // 4. 权限校验通过，继续执行后续逻辑
    next();
  };
};