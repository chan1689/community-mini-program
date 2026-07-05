const request = require('../../utils/request.js');
const { formatTime } = require('../../utils/util.js');

Page({
  data: {
    activeTab: 'enter', // enter=入场录入，exit=离场录入
    carNumber: '',
    enterTime: '', // 入场时间
    exitTime: '' // 离场时间
  },

  onLoad() {
    // 页面加载时，初始化两个时间为当前时间
    const nowTime = this.formatDateTime(new Date());
    this.setData({
      enterTime: nowTime,
      exitTime: nowTime
    });
  },

  onShow() {
    // 页面显示时（切后台/切页回来），更新当前Tab的时间
    this.updateCurrentTime();
  },

  // ========== 核心：封装时间工具函数 ==========
  /**
   * 格式化日期时间为 YYYY-MM-DD HH:mm 格式
   * @param {Date} date 日期对象
   * @returns 格式化后的时间字符串
   */
  formatDateTime(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    const hours = String(date.getHours()).padStart(2, '0');
    const minutes = String(date.getMinutes()).padStart(2, '0');
    return `${year}-${month}-${day} ${hours}:${minutes}`;
  },

  /**
   * 更新当前Tab对应的时间为最新时间
   */
  updateCurrentTime() {
    const nowTime = this.formatDateTime(new Date());
    const { activeTab } = this.data;
    if (activeTab === 'enter') {
      this.setData({ enterTime: nowTime });
    } else {
      this.setData({ exitTime: nowTime });
    }
  },

  // ========== Tab切换 ==========
  onTabChange(e) {
    const tab = e.currentTarget.dataset.tab;
    this.setData({ activeTab: tab }, () => {
      // 切换Tab后，自动更新对应时间为最新
      this.updateCurrentTime();
    });
  },

  // ========== 输入框绑定 ==========
  onCarNumberInput(e) {
    this.setData({ carNumber: e.detail.value.toUpperCase() });
  },

  onEnterTimeChange(e) {
    this.setData({ enterTime: e.detail.value });
  },

  onExitTimeChange(e) {
    this.setData({ exitTime: e.detail.value });
  },

  // ========== 核心业务：提交入场/离场 ==========
  // 提交入场记录
  async submitEnter() {
    const { carNumber, enterTime } = this.data;
    if (!carNumber.trim()) {
      return wx.showToast({ title: '请输入车牌号', icon: 'none' });
    }

    try {
      wx.showLoading({ title: '提交中...' });
      const res = await request.post('/parking/enter', {
        car_number: carNumber,
        enter_time: enterTime
      });
      if (res.code === 200) {
        wx.showToast({ title: '入场录入成功' });
        // 提交成功后，清空车牌号，重置时间为最新
        this.setData({ carNumber: '', enterTime: this.formatDateTime(new Date()) });
      } else {
        wx.showToast({ title: res.msg || '提交失败', icon: 'none' });
      }
    } catch (err) {
      wx.showToast({ title: '提交失败', icon: 'none' });
    } finally {
      wx.hideLoading();
    }
  },

  // 提交离场记录
  async submitExit() {
    const { carNumber, exitTime } = this.data;
    if (!carNumber.trim()) {
      return wx.showToast({ title: '请输入车牌号', icon: 'none' });
    }

    try {
      wx.showLoading({ title: '提交中...' });
      const res = await request.post('/parking/exit', {
        car_number: carNumber,
        exit_time: exitTime
      });
      if (res.code === 200) {
        // 显示计算结果
        const { parkDuration, totalFee, payStatus } = res.data;
        wx.showModal({
          title: '录入成功',
          content: `停车时长：${parkDuration}分钟\n停车费用：${totalFee}元\n状态：${payStatus}`,
          showCancel: false
        });
        // 清空车牌号，重置时间为最新
        this.setData({ carNumber: '', exitTime: this.formatDateTime(new Date()) });
      } else {
        wx.showToast({ title: res.msg || '提交失败', icon: 'none' });
      }
    } catch (err) {
      wx.showToast({ title: '提交失败', icon: 'none' });
    } finally {
      wx.hideLoading();
    }
  },

  // ========== 下拉刷新 ==========
  onPullDownRefresh() {
    // 下拉时，更新当前Tab的时间为最新
    this.updateCurrentTime();
    // 刷新完成后，停止下拉刷新动画
    wx.stopPullDownRefresh();
  }
});