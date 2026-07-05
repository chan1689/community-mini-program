const request = require('../../utils/request');

Page({
  data: {
    ownerCount: 0,
    propertyCount: 0,
    repairCount: 0,
    unfinishedRepairCount: 0
  },

  onShow() {
    if (this.getTabBar()) {
      this.getTabBar().refreshTabBar();
    }
  },
  onLoad() {
    const token = wx.getStorageSync('token');
    const userInfo = wx.getStorageSync('userInfo');
    if (!token || !userInfo || userInfo.role !== 'admin') {
      // 未登录或不是管理员，直接跳回登录页
      wx.redirectTo({ url: '/pages/login/login' });
      return;
    }
    this.getDashboardData();
  },

  // 获取仪表盘数据
  async getDashboardData() {
    try {
      wx.showLoading({ title: '加载中...' });
      const res = await request.get('/admin/dashboard');
      // ✅ 注意：根据你的接口返回结构调整取值
      if (res.code === 200) {
        this.setData(res.data);
      } else {
        wx.showToast({ title: res.msg || '加载失败', icon: 'none' });
      }
    } catch (err) {
      console.error('仪表盘数据加载失败：', err);
      wx.showToast({ title: '请检查登录状态或联系管理员', icon: 'none' });
    } finally {
      wx.hideLoading();
    }
  },

  // 跳转用户管理
  gotoUserManage() {
    wx.switchTab({ url: '/pages/admin-user-manage/admin-user-manage' });
  },

  // 跳转小区管理
  gotoCommunityManage() {
    wx.switchTab({ url: '/pages/admin-community-manage/admin-community-manage' });
  },

  // 跳转报修统计
  gotoRepairStats() {
    wx.navigateTo({ url: '/pages/admin-repair-stats/admin-repair-stats' });
  },

  // 跳转系统设置
  gotoSystemSetting() {
    wx.switchTab({ url: '/pages/admin-system-setting/admin-system-setting' });
  }
});