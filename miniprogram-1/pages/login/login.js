const app = getApp();
const request = require('../../utils/request');

Page({
  data: {
    phone: '',
    password: '',
    // 微信授权弹窗相关
    showAuthModal: false,
    tempAvatar: '',
    tempNickname: '',
    // 手机号登录弹窗相关
    showPhoneLoginModal: false,
  },

  // 微信授权弹窗：选择头像
  onChooseAvatar(e) {
    this.setData({
      tempAvatar: e.detail.avatarUrl,
    });
    // 小延迟确保数据同步，然后打开弹窗
    setTimeout(() => {
      this.showAuthModal();
    }, 100);
  },
  // 打开授权弹窗时计算 hasPhone
  showAuthModal() {
    this.setData({
      showAuthModal: true
    });
  },
  // 输入昵称
  onNicknameInput(e) {
    this.setData({ tempNickname: e.detail.value });
  },

  // 关闭授权弹窗
  hideAuthModal() {
    this.setData({
      showAuthModal: false,
      tempAvatar: '',
      tempNickname: '',
      tempPhone: ''
    });
  },
  // 确认授权（微信登录）
  async confirmAuth() {
    const { tempAvatar, tempNickname } = this.data;
    if (!tempNickname) {
      wx.showToast({ title: '请输入昵称', icon: 'none' });
      return;
    }

    wx.showLoading({ title: '登录中...' });
    try {
      const { code } = await wx.login();
      if (!code) throw new Error('获取微信凭证失败');

      const res = await request.post('/auth/wechat-login', {
        code,
        avatarUrl: tempAvatar,
        nickName: tempNickname,
        phone: ''
      });

      if (res.code === 200) {
        app.globalData.userInfo = res.user;
        app.globalData.token = res.token;
        wx.setStorageSync('userInfo', res.user);
        wx.setStorageSync('token', res.token);

        wx.showToast({ title: '登录成功', icon: 'success' });
        this.hideAuthModal();
        app.globalData.needCompleteInfo = true;
        setTimeout(() => {
          wx.switchTab({ url: '/pages/index/index' });
        }, 1500);
      } else {
        wx.showToast({ title: res.msg || '登录失败', icon: 'none' });
      }
    } catch (err) {
      console.error('微信登录失败:', err);
      wx.showToast({ title: err.msg || '登录失败，请重试', icon: 'none' });
    } finally {
      wx.hideLoading();
    }
  },

  // 手机号登录弹窗：显示/隐藏
  showPhoneLoginModal() {
    this.setData({ showPhoneLoginModal: true });
  },
  hidePhoneLoginModal() {
    this.setData({ showPhoneLoginModal: false, phone: '', password: '' });
  },

  // 原手机号登录逻辑
  onPhoneInput(e) { this.setData({ phone: e.detail.value }); },
  onPwdInput(e) { this.setData({ password: e.detail.value }); },
  async onLogin() {
    const { phone, password } = this.data;
    if (!phone || !password) {
      wx.showToast({ title: '请填写完整信息', icon: 'none' });
      return;
    }
    // if (!/^1[3-9]\d{9}$/.test(phone)) {
    //   wx.showToast({ title: '请输入正确的手机号', icon: 'none' });
    //   return;
    // }

    wx.showLoading({ title: '登录中...' });
    try {
      const res = await request.post('/auth/login', { phone, password });
      if (res.code === 200) {
        app.globalData.userInfo = res.user;
        app.globalData.token = res.token;
        wx.setStorageSync('userInfo', res.user);
        wx.setStorageSync('token', res.token);

        wx.showToast({ title: '登录成功', icon: 'success' });
        this.hidePhoneLoginModal();
        setTimeout(() => {
          // 根据角色身份跳转
        const role = res.user.role;
        if (role === 'admin') {
          wx.switchTab({ 
            url: '/pages/admin-dashboard/admin-dashboard' 
          });
        } else {
          wx.switchTab({ 
            url: '/pages/index/index' 
          });
        }
        }, 1500);
      } else {
        wx.showToast({ title: res.msg || '登录失败', icon: 'none' });
      }
    } catch (err) {
      console.error('手机号登录失败:', err);
      wx.showToast({ title: err.msg || '登录失败，请重试', icon: 'none' });
    } finally {
      wx.hideLoading();
    }
  },
  onResetPwd() {
    wx.navigateTo({ url: '/pages/reset-password/reset-password' });
  }
});