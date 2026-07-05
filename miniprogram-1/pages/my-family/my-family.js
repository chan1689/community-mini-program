const request = require('../../utils/request.js');
Page({
  data: {
    buildingRoom: '',
    familyList: []
  },

  onLoad(options) {
    console.log('接收的参数:', options); // 先打印看参数是否传过来
    const buildingRoom = decodeURIComponent(options.building_room  || '');
    this.setData({ buildingRoom   });
    console.log('设置后的 buildingRoom:', this.data.buildingRoom);
    this.loadFamily();
  },

  async loadFamily() {
    const { buildingRoom  } = this.data;
    console.log('loadFamily 中的 buildingRoom:', buildingRoom); // 再次确认
    if (!buildingRoom) {
      wx.showToast({ title: '住址信息缺失，无法加载家庭', icon: 'none' });
      return;
    }

    try {
      wx.showLoading({ title: '加载中...' });
      // 确保参数正确拼接到 URL
      const url = `/user/familymembers?building_room=${encodeURIComponent(buildingRoom)}`;
      console.log('请求 URL:', url); // 打印请求地址，检查参数
      const res = await request.get(url);
      console.log('接口返回数据:', res.data); // 看后端返回了什么
      this.setData({ familyList: res.data || [] });
    } catch (err) {
      wx.showToast({ title: '加载失败', icon: 'none' });
      console.error('加载家庭成员失败：', err);
    } finally {
      wx.hideLoading();
    }
  },

  // 头像加载失败时显示默认头像
  handleAvatarError(e) {
    const { index } = e.currentTarget.dataset;
    const { familyList } = this.data;
    if (familyList[index]) {
      familyList[index].avatar = '/images/default-avatar.png'; // 替换为你的默认头像路径
      this.setData({ familyList });
    }
  }
});