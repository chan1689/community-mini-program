const request = require('../../utils/request.js');

Page({
  data: {
    complaint: {},
    handleRemark: ''
  },

  onLoad(options) {
    if (options.item) {
      const complaint = JSON.parse(decodeURIComponent(options.item));
      this.setData({ complaint });
    }
  },

  onRemarkInput(e) {
    this.setData({ handleRemark: e.detail.value });
  },

  async onSubmit() {
    const { complaint, handleRemark } = this.data;
    if (!handleRemark.trim()) {
      return wx.showToast({ title: '请填写处理备注', icon: 'none' });
    }

    try {
      wx.showLoading({ title: '提交中...' });
      await request.put(`/complaint/handle/${complaint.id}`, {
        handle_remark: handleRemark.trim(),
        status: 1
      });
      wx.hideLoading();
      wx.showToast({ title: '处理成功', icon: 'success' });
      setTimeout(() => {
        wx.navigateBack();
      }, 1500);
    } catch (err) {
      wx.hideLoading();
      console.error('处理失败:', err);
      wx.showToast({ title: err.msg || '处理失败', icon: 'none' });
    }
  }
});