const request = require('../../utils/request');

Page({
  data: {
    ownerPhone: '',
    newPassword: ''
  },

  // 输入业主手机号
  onOwnerPhoneInput(e) {
    this.setData({ ownerPhone: e.detail.value });
  },

  // 输入新密码
  onNewPwdInput(e) {
    this.setData({ newPassword: e.detail.value });
  },

  // 提交重置
  async submitReset() {
    const { ownerPhone, newPassword } = this.data;
    if (!ownerPhone || !newPassword) {
      return wx.showToast({ title: '请填写完整信息', icon: 'none' });
    }
    try {
      wx.showLoading({ title: '重置中...' });
      const res = await request.post('/auth/adminResetPassword', {
        phone: ownerPhone,
        newPassword
      }, {
        headers: { Authorization: `Bearer ${wx.getStorageSync('token')}` }
      });
      wx.hideLoading();
      wx.showModal({
        title: '密码重置成功',       // 弹窗标题
        content: `业主手机号：${ownerPhone}\n新密码：${newPassword}\n\n请将新密码告知业主，并提醒业主登录后及时修改！`, // 弹窗内容（显示密码）
        showCancel: false,           // 不显示取消按钮
        confirmText: '确认',         // 确认按钮文字
        confirmColor: '#07c160',     // 确认按钮颜色（可选）
        success: () => {
          // 点击确认后清空表单
          this.setData({ ownerPhone: '', newPassword: '' });
        }
      });
    } catch (err) {
      wx.hideLoading();
      wx.showToast({ title: err.msg || '重置失败', icon: 'none' });
    }
  }
});