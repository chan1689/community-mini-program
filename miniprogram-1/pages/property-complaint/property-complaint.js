const app = getApp();
const request = require('../../utils/request');

Page({
  data: {
    list: [],
    filteredList: [],   // 搜索过滤列表
    searchKeyword: '',  // 搜索关键词
    statusOptions: [
      { id: 0, name: '待处理' },
      { id: 1, name: '已处理' }
    ]
  },

  onShow() {
    if (!app.isProperty()) {
      wx.showToast({ title: '无权限访问', icon: 'none' });
      wx.navigateBack();
      return;
    }
    this.setData({
      searchKeyword: '',
      filteredList: []
    })
    this.getComplaintList();
  },

  // 获取投诉列表
  async getComplaintList() {
    try {
      wx.showLoading({ title: '加载中' });
      const res = await request.get('/complaint/property/list');
      this.setData({
        list: res.data || [],
        filteredList: res.data || []
      });
      wx.hideLoading();
    } catch (err) {
      console.error('获取投诉失败', err);
      wx.hideLoading();
      wx.showToast({ title: '获取失败', icon: 'none' });
      this.setData({ list: [], filteredList: [] });
    }
  },

  // ======================
  // 🔍 搜索功能（和报修页一致）
  // ======================
  onSearchInput(e) {
    const keyword = e.detail.value;
    this.setData({ searchKeyword: keyword });
    this.doFilter(keyword);
  },

  doFilter(keyword) {
    const { list } = this.data;
    if (!keyword.trim()) {
      this.setData({ filteredList: list });
      return;
    }
    const filtered = list.filter(item =>
      (item.title && item.title.includes(keyword)) ||
      (item.content && item.content.includes(keyword)) ||
      (item.username && item.username.includes(keyword))
    );
    this.setData({ filteredList: filtered });
  },

  clearSearch() {
    this.setData({
      searchKeyword: '',
      filteredList: this.data.list
    });
  },

  // 状态修改
  async changeStatus(e) {
    const id = e.currentTarget.dataset.id;
    const status = e.detail.value;
    try {
      await request.post('/complaint/updateStatus', { id, status });
      wx.showToast({ title: '状态更新成功' });
      this.getComplaintList();
    } catch (err) {
      wx.showToast({ title: '操作失败', icon: 'none' });
    }
  },

  // 拨号
  callOwner(e) {
    const phone = e.currentTarget.dataset.phone;
    wx.makePhoneCall({ phoneNumber: phone });
  },

  // 详情
  gotoHandle(e) {
    const item = encodeURIComponent(JSON.stringify(e.currentTarget.dataset.item));
    wx.navigateTo({
      url: `/pages/property-complaint-handle/property-complaint-handle?item=${item}`
    });
  }
});