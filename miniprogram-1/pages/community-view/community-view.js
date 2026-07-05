const request = require('../../utils/request');

Page({
  data: {
    communityInfo: {}
  },

  onLoad() {
    this.getCommunityInfo();
  },

  // 获取小区信息（只读）
  async getCommunityInfo() {
    try {
      wx.showLoading({ title: '加载中...' });
      const res = await request.get('/community/info');
      if (res.code === 200) {
        this.setData({ communityInfo: res.data });
      }
    } catch (err) {
      wx.showToast({ title: '加载失败', icon: 'none' });
    } finally {
      wx.hideLoading();
    }
  }
});