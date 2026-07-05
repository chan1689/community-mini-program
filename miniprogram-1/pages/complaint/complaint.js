// 导入请求工具（根据你的项目路径调整）
const request = require('../../utils/request.js');

Page({
  data: {
    // 原有表单数据
    title: '',
    content: '',
    phone: '',
    // 新增：标签切换
    activeTab: 0, // 0-提交投诉 1-投诉记录
    recordList: [],
    pageNum: 1,      // 当前页码
    pageSize: 10,    // 每页条数
    total: 0,        // 总记录数
    hasMore: true,   // 是否还有更多数据
    isLoading: false // 防止重复请求
  },

  onLoad() {
    this.getComplaintRecords(false);
  },

  // 页面显示时重置到第1页
  onShow() {
    this.setData({
      pageNum: 1,
      hasMore: true,
      recordList: []
    });
    this.getComplaintRecords(false);
  },
  // 新增：切换标签
  switchTab(e) {
    const index = Number(e.currentTarget.dataset.index);
    this.setData({ activeTab: index });
    // 切换到投诉记录时自动加载数据
    if (index === 1) {
      this.getComplaintRecords();
    }
  },

  // 新增：获取当前用户的投诉记录
  async getComplaintRecords(isLoadMore = false) {
    // 防止重复请求
    if (this.data.isLoading) return;
    this.setData({ isLoading: true });
    try {
      if (!isLoadMore) {
        wx.showLoading({ title: '加载中...' });
      }

      const url = `/complaint/my/list?pageNum=${this.data.pageNum}`;
      const res = await request.get(url);
      // 从返回的data里解构分页数据
      const { list, pageNum, pageSize, total } = res.data;
      // 加载更多时拼接数据，刷新时覆盖数据
      const newList = isLoadMore 
        ? [...this.data.recordList, ...list] 
        : list;
      this.setData({
        recordList: newList,
        pageNum: pageNum,
        pageSize: pageSize,
        total: total,
        hasMore: Number(pageNum) * Number(pageSize) < Number(total),
        isLoading: false
      });
      wx.hideLoading();
    } catch (err) {
      console.error('获取投诉记录失败:', err);
      wx.hideLoading();
      wx.showToast({ title: err.msg || '获取失败', icon: 'none' });
      // 加载更多失败时页码回退
      if (isLoadMore) {
        this.setData({ pageNum: this.data.pageNum - 1 });
      } else {
        this.setData({ recordList: [], hasMore: false });
      }
      this.setData({ isLoading: false });
    }
  },

  // 下拉刷新
  onPullDownRefresh() {
    this.setData({ pageNum: 1, hasMore: true });
    this.getComplaintRecords(false).finally(() => {
      wx.stopPullDownRefresh();
    });
  },

  // 上拉加载更多
  onReachBottom() {
    if (!this.data.hasMore) {
      wx.showToast({ title: '已加载全部投诉记录', icon: 'none' });
      return;
    }
    // 页码+1后请求下一页
    const newPageNum = this.data.pageNum + 1;
    this.setData({ pageNum: newPageNum }, () => {
      this.getComplaintRecords(true);
    });
  },

  // 原有输入事件
  onTitleInput(e) { this.setData({ title: e.detail.value }); },
  onContentInput(e) { this.setData({ content: e.detail.value }); },
  onPhoneInput(e) { this.setData({ phone: e.detail.value }); },

  // 原有提交事件
  async onSubmit() {
    const { title, content, phone } = this.data;
    if (!title.trim() || !content.trim() || !phone.trim()) {
      return wx.showToast({ title: '请填写完整信息', icon: 'none' });
    }
    const phoneReg = /^1[3-9]\d{9}$/;
    if (!phoneReg.test(phone)) {
      return wx.showToast({ title: '请输入正确的手机号', icon: 'none' });
    }
    try {
      wx.showLoading({ title: '提交中...' });
      await request.post('/complaint/add', { title, content, phone });
      wx.hideLoading();
      wx.showToast({ title: '提交成功', icon: 'success' });
      // 提交成功后清空表单
      this.setData({ title: '', content: '', phone: '' });
    } catch (err) {
      wx.hideLoading();
      console.error('提交失败:', err);
      wx.showToast({ title: err.msg || '提交失败', icon: 'none' });
    }
  }
});