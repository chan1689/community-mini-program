const request = require('../../utils/request');

Page({
  data: {
    // 系统基础信息
    sysInfo: {
      name: '',
      version: '',
      copyright: '',
      service_phone: ''
    },
    // 全局参数配置
    globalConfig: {
      page_size: 10,
      bill_cycle: 'month',
      notice_push: 1
    },
  },

  onLoad() {
    this.getSystemConfig();
  },
  onShow(){
    if (this.getTabBar()) {
      this.getTabBar().refreshTabBar();
    }
  },
  // ======================
  // 获取系统配置
  // ======================
  async getSystemConfig() {
    try {
      wx.showLoading({ title: '加载中...' });
      const res = await request.get('/system/config');
      if (res.code === 200) {
        const { sysInfo, globalConfig } = res.data;
        this.setData({
          sysInfo,
          globalConfig,
        });
      }
    } catch (err) {
      wx.showToast({ title: '加载配置失败', icon: 'none' });
    } finally {
      wx.hideLoading();
    }
  },

  // ======================
  // 输入框事件
  // ======================
  onSysNameInput(e) {
    this.setData({ 'sysInfo.name': e.detail.value });
  },
  onSysVersionInput(e) {
    this.setData({ 'sysInfo.version': e.detail.value });
  },
  onSysCopyrightInput(e) {
    this.setData({ 'sysInfo.copyright': e.detail.value });
  },
  onSysPhoneInput(e) {
    this.setData({ 'sysInfo.service_phone': e.detail.value });
  },
  onPageSizeInput(e) {
    this.setData({ 'globalConfig.page_size': parseInt(e.detail.value) || 10 });
  },

  // 公告推送开关
  onNoticePushChange(e) {
    this.setData({
      'globalConfig.notice_push': e.detail.value ? 1 : 0
    });
  },
  // 免费时长输入变化
  onFreeMinutesChange(e) {
    this.setData({
      'globalConfig.free_minutes': parseInt(e.detail.value) || 0
    });
  },

  // 每小时费用变化
  onFeePerHourChange(e) {
    this.setData({
      'globalConfig.fee_per_hour': parseFloat(e.detail.value) || 0
    });
  },

  // 单日封顶费用变化
  onDailyMaxFeeChange(e) {
    this.setData({
      'globalConfig.daily_max_fee': parseFloat(e.detail.value) || 0
    });
  },

  // ======================
  // 保存所有配置
  // ======================
  async saveConfig() {
    try {
      wx.showLoading({ title: '保存中...' });
      const { sysInfo, globalConfig } = this.data;
      console.log('前端要提交的配置', { sysInfo, globalConfig });
      const res = await request.put('/system/config', {
        sysInfo,
        globalConfig
      });
      console.log('后端返回结果', res);
      if (res.code === 200) {
        wx.showToast({ title: '保存成功' });
      } else {
        wx.showToast({ title: res.msg || '保存失败', icon: 'none' });
      }
    } catch (err) {
      wx.showToast({ title: '保存配置失败', icon: 'none' });
    } finally {
      wx.hideLoading();
    }
  }
});