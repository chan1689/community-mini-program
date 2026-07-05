const app = getApp();
const request = require('../../utils/request')

Page({
  data: {
    userInfo: {
      building: '',
      room: '',
      phone: '',
      password: '',
      username: '',
      avatar: ''
    }
  },

  onLoad() {
    // 页面加载时，可以从全局数据或缓存中获取用户已有信息
    const userInfo = getApp().globalData.userInfo;
    if (userInfo) {
      this.setData({ userInfo });
    }
  },

  onNameInput(e){
    this.setData({ 'userInfo.username': e.detail.value })
  },
  onBuildingInput(e) {
    this.setData({ 'userInfo.building': e.detail.value });
  },

  onRoomInput(e) {
    this.setData({ 'userInfo.room': e.detail.value });
  },

  onPhoneInput(e) {
    this.setData({ 'userInfo.phone': e.detail.value });
  },

  onPasswordInput(e) {
    this.setData({ 'userInfo.password': e.detail.value });
  },

  async saveInfo() {
    try {
      const userInfo = { ...this.data.userInfo };
      // 调用工具函数格式化
      userInfo.building = this.formatBuilding(userInfo.building);
      // 调用后端接口保存信息
      await request.post('/user/update-info', userInfo);  
      wx.showToast({ title: '保存成功', icon: 'success' });
      // 更新全局用户信息
      getApp().globalData.userInfo = userInfo;
      // 返回个人中心
      wx.navigateBack();
    } catch (err) {
      wx.showToast({ title: '保存失败，请重试', icon: 'none' });
      console.error('保存失败:', err); 
    }
  },

  formatBuilding(building) {
    //  处理空值/非字符串情况
    if (!building || typeof building !== 'string') return '';
    //  移除所有"栋"字、空格，只保留数字
    let buildingNum = building.replace(/栋/g, '').trim().replace(/\D/g, '');
    //  拼接统一格式，无有效数字则返回空
    return buildingNum ? `${buildingNum}栋` : '';
  },
});