const request = require('../../utils/request');

Page({
  data: {
    communityInfo: {}
  },

  onLoad() {
    this.getCommunityInfo();
  },

  onShow(){
    if (this.getTabBar()) {
      this.getTabBar().refreshTabBar();
    }
  },
  // 获取小区信息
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
  },

  // 日期选择（成立时间）
  onDateChange(e) {
    this.setData({
      'communityInfo.establish_time': e.detail.value
    });
  },

  // 提交表单
  async formSubmit(e) {
    try {
      wx.showLoading({ title: '保存中...' });
      const formData = e.detail.value;
      const res = await request.put('/community/info', formData);
      if (res.code === 200) {
        wx.showToast({ title: '保存成功' });
        this.getCommunityInfo(); // 刷新数据
      } else {
        wx.showToast({ title: res.msg, icon: 'none' });
      }
    } catch (err) {
      wx.showToast({ title: '保存失败', icon: 'none' });
    } finally {
      wx.hideLoading();
    }
  }
});