const request = require('../../utils/request');

Page({
  data: {
    phone: '',
    code: '',
    newPassword: '',
    confirmPassword: '',
    isSendingCode: false,
    codeCountdown: 0,
    // 新增：密码强度相关
    pwdStrength: 'weak', // weak:弱 medium:中 strong:强
    pwdStrengthText: '密码强度：弱',
    pwdStrengthColor: '#ff4d4f' // 红：弱 黄：中 绿：强
  },

  // 输入手机号
  onPhoneInput(e) {
    this.setData({ phone: e.detail.value });
  },

  // 输入验证码
  onCodeInput(e) {
    this.setData({ code: e.detail.value });
  },

  // 输入新密码（新增密码强度校验）
  onPwdInput(e) {
    const newPassword = e.detail.value;
    this.setData({ newPassword });
    
    // 实时计算密码强度
    this.calcPwdStrength(newPassword);
  },

  // 输入确认密码
  onConfirmPwdInput(e) {
    this.setData({ confirmPassword: e.detail.value });
  },

  // 新增：计算密码强度
  calcPwdStrength(password) {
    let strength = 'weak';
    let text = '密码强度：弱';
    let color = '#ff4d4f';

    // 规则：
    // 弱：6-8位纯数字/纯字母
    // 中：9-11位 或 含字母+数字
    // 强：12位以上 或 含字母+数字+特殊字符
    const len = password.length;
    const hasLetter = /[a-zA-Z]/.test(password);
    const hasNumber = /\d/.test(password);
    const hasSpecial = /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]+/.test(password);

    if (len >= 6) {
      if ((len >= 9 && len <= 11) || (hasLetter && hasNumber)) {
        strength = 'medium';
        text = '密码强度：中';
        color = '#faad14';
      }
      if (len >= 12 || (hasLetter && hasNumber && hasSpecial)) {
        strength = 'strong';
        text = '密码强度：强';
        color = '#52c41a';
      }
    }

    this.setData({
      pwdStrength: strength,
      pwdStrengthText: text,
      pwdStrengthColor: color
    });
  },

  // 获取验证码
  async getVerifyCode() {
    const { phone } = this.data;
    if (!phone) 
    return wx.showToast({ title: '请输入手机号', icon: 'none' });
    if (this.data.isSendingCode) return;

    this.setData({ isSendingCode: true, codeCountdown: 60 });
    const timer = setInterval(() => {
      const { codeCountdown } = this.data;
      if (codeCountdown <= 1) {
        clearInterval(timer);
        this.setData({ isSendingCode: false, codeCountdown: 0 });
      } else {
        this.setData({ codeCountdown: codeCountdown - 1 });
      }
    }, 1000);

    try {
      const res = await request.post('/auth/sendResetCode', { phone });
      wx.showToast({ title: res.msg, icon: 'success' });
    } catch (err) {
      console.error('获取验证码失败', err);
      wx.showToast({ title: err.msg || '发送失败', icon: 'none' });
      clearInterval(timer);
      this.setData({ isSendingCode: false, codeCountdown: 0 });
    }
  },

  // 提交重置密码
  async submitReset() {
    const { phone, code, newPassword, confirmPassword, pwdStrength } = this.data;

    // 基础校验
    if (!phone || !code || !newPassword || !confirmPassword) {
      return wx.showToast({ title: '请填写完整信息', icon: 'none' });
    }

    // 密码长度校验
    if (newPassword.length < 6) {
      return wx.showToast({ title: '新密码至少6位', icon: 'none' });
    }

    // 两次密码一致性校验
    if (newPassword !== confirmPassword) {
      return wx.showToast({ title: '两次输入的密码不一致', icon: 'none' });
    }

    // 可选：提示弱密码（不强制拦截，仅提示）
    if (pwdStrength === 'weak') {
      wx.showModal({
        title: '提示',
        content: '您设置的密码强度较弱，容易被破解，建议使用字母+数字组合的密码。',
        confirmText: '继续使用',
        cancelText: '重新设置',
        success: (res) => {
          if (!res.confirm) return; // 用户取消则不提交
          this.doResetPassword(); // 执行重置
        }
      });
    } else {
      this.doResetPassword(); // 中/强密码直接提交
    }
  },

  // 新增：实际执行重置密码
  async doResetPassword() {
    const { phone, code, newPassword } = this.data;
    try {
      const res = await request.post('/auth/resetPassword', {
        phone, code, newPassword
      });
      wx.showToast({ title: res.msg, icon: 'success' });
      setTimeout(() => {
        wx.navigateTo({ url: '/pages/login/login' });
      }, 1500);
    } catch (err) {
      wx.showToast({ title: err.msg || '重置失败', icon: 'none' });
    }
  }
});