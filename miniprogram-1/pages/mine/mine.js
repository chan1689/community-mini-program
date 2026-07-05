const app = getApp();
const { baseUrl } = require('../../utils/request.js');

Page({
  data: {
    userInfo: {},
  },

  // 用 onShow 替代 onLoad，确保每次页面显示都能获取最新的用户信息
  onShow() {
    this.loadUserInfo();
    if (typeof this.getTabBar === 'function' && this.getTabBar()) {
      this.getTabBar().setData({
        selected: 4
      });
      this.getTabBar().initTabBar();
    }
  },

  // 统一加载用户信息的方法
  loadUserInfo() {
    // 1. 先尝试从全局数据获取
    let globalUserInfo = app.globalData.userInfo || {};

    // 2. 如果全局数据为空，尝试从本地缓存读取
    if (Object.keys(globalUserInfo).length === 0) {
      globalUserInfo = wx.getStorageSync('userInfo') || {};
    }
    
    // 3. 将信息设置到页面数据中
    this.setData({
      userInfo: {
        nickname: globalUserInfo.username || '未设置昵称',
        // 兜底使用默认头像
        avatar: globalUserInfo.avatar || '/images/default-avatar.png',
        building: globalUserInfo.building || '',
        room: globalUserInfo.room || '',
        role: globalUserInfo.role || '业主'
      }
    });
  },

  // 原生头像选择回调
  onChooseAvatar(e) {
    const { avatarUrl } = e.detail;

    // 更新本地头像显示
    this.setData({
      'userInfo.avatar': avatarUrl
    });

    // 同步到全局数据
    app.globalData.userInfo.avatar = avatarUrl;
    // 同步到本地缓存，确保刷新后不丢失
    wx.setStorageSync('userInfo', app.globalData.userInfo);

    // 上传到后端保存
    this.uploadAvatar(avatarUrl);
  },

  // 上传头像到后端
  uploadAvatar(tempFilePath) {
    wx.uploadFile({
      url: `${baseUrl}/user/avatar`,
      filePath: tempFilePath,
      name: 'avatar',
      header: {
        'Authorization': 'Bearer ' + app.globalData.token
      },
      success: (res) => {
        const data = JSON.parse(res.data);
        if (data.code === 0) {
          wx.showToast({ title: '头像更新成功' });
        } else {
          wx.showToast({ title: '头像上传失败', icon: 'none' });
        }
      },
      fail: (err) => {
        console.error('上传失败详情：', err);
        wx.showToast({ title: '网络异常，上传失败', icon: 'none' });
      }
    });
  },

  gotoPay() {
    wx.navigateTo({ url: '/pages/pay/pay' });
  },

  onLogout() {
    wx.showModal({
      title: '确认退出',
      content: '是否退出当前账号？',
      success: (res) => {
        if (res.confirm) {
          // 清除本地存储和全局数据
          wx.removeStorageSync('token');
          wx.removeStorageSync('userInfo');
          app.globalData.token = null;
          app.globalData.userInfo = {};
          // 跳转到登录页
          wx.redirectTo({ url: '/pages/login/login' });
        }
      }
    });
  },

  goToMyInfo() {
    wx.navigateTo({
      url: '/pages/my-info/my-info'
    });
  },
  goToMyComplaint(){
    wx.navigateTo({
      url: '/pages/payments/payments'
    });
  },
  goToMyFamily(){
    const user = getApp().globalData.userInfo;
    let buildingRoom = user.building_room || user.buildingRoom;
    if (!buildingRoom && user.building && user.room) {
      // 若没有统一字段，自动拼接为 "12栋702" 格式
      buildingRoom = `${user.building}${user.room}`;
    }
    if (!buildingRoom) {
      wx.showToast({ title: '您未填写住址信息', icon: 'none' });
      return;
    }
    console.log('跳转参数 buildingRoom:', buildingRoom);
    wx.navigateTo({
      url: `/pages/my-family/my-family?building_room=${encodeURIComponent(buildingRoom)}`
    });
  },
  goToCommunityView(){
    wx.navigateTo({
      url: '/pages/community-view/community-view'
    })
  }
});