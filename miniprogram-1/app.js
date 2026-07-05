App({
  globalData: {
    token: '',          // 登录 Token
    needCompleteInfo: false, // 新增：初始化完善信息标记
    userInfo: {         // 用户完整信息（初始化空字段）
      id: '',
      username: '',
      avatar: '',
      role: '',
      phone: '',
      building: '',
      room: ''
    }
  },

  // 小程序启动时，从本地缓存恢复用户信息
  onLaunch() {
    const userInfo = wx.getStorageSync('userInfo');
    const token = wx.getStorageSync('token');
    // 优化：分开判断 Token 和用户信息，避免因一个缺失导致全部失效
    if (token) {
      this.globalData.token = token;
    } 
    // 关键：确保 userInfo 有默认字段，避免后续读取时 undefined
    if (userInfo) {
      this.globalData.userInfo = {
        // 初始化默认空字段，兼容微信登录用户的信息结构
        building: '',
        room: '',
        phone: '',
        avatar: '',
        username: '',
        id: '',
        role: '',
        // 合并缓存中的用户信息，覆盖默认值
        ...userInfo
      };
      // 单独存储 role，保持原有逻辑
      this.globalData.role = userInfo.role || '';
    } else {
      // 无缓存时初始化空对象，避免后续调用报错
      this.globalData.userInfo = {
        building: '',
        room: '',
        phone: '',
        avatar: '',
        username: '',
        id: '',
        role: ''
      };
      this.globalData.role = '';
    }
  },

  // 判断是否为物业角色
  isProperty() {
    const userInfo = this.globalData.userInfo || {};
  // 确保返回 true 当角色是 property 或 admin
    return userInfo.role === 'property' || userInfo.role === 'admin';
  },

  // 判断是否为业主角色
  isOwner() {
    return this.globalData.role === 'owner';
  },

  // 登出操作，清空缓存和全局数据
  logout() {
    wx.removeStorageSync('userInfo');
    wx.removeStorageSync('token');
    this.globalData.userInfo = null;
    this.globalData.token = null;
    this.globalData.role = null;
    this.globalData.userInfo = {
      id: '',
      username: '',
      avatar: '',
      role: '',
      phone: '',
      building: '',
      room: ''
    };
    this.globalData.token = '';
    this.globalData.role = '';
    this.globalData.needCompleteInfo = false; // 登出时重置完善信息标记
    // 跳转到登录页
    wx.redirectTo({ url: '/pages/login/login' });
  }
});