const app = getApp();
const request = require('../../utils/request');

Page({
  data: {
    list: [],           // 原始公告列表
    filteredList: [],   // 过滤后展示的列表
    searchKeyword: '', // 搜索关键词
    isProperty: false,
    pageNum: 1,
    pageSize: 10,
    total: 0,
    hasMore: true,
    isLoading: false
  },

  onShow() {
    this.setData({
      isProperty: app.isProperty(),
      pageNum: 1,
      hasMore: true,
      list: [],
      searchKeyword: '', // 重置搜索关键词
      filteredList: []   // 重置过滤列表
    });
    this.getNoticeList(false);
    if (typeof this.getTabBar === 'function' && this.getTabBar()) {
      this.getTabBar().setData({ selected: 1 });
      this.getTabBar().initTabBar();
    }
  },

  onLoad() {
    this.getNoticeList(false);
  },

  // 获取公告列表
  async getNoticeList(isLoadMore = false) {
    if (this.data.isLoading) return;
    this.setData({ isLoading: true });
    try {
      if (!isLoadMore) wx.showLoading({ title: '加载中...', mask: true });
      const url = `/notice/list?pageNum=${this.data.pageNum}`;
      const res = await request.get(url);
      const { list, pageNum, pageSize, total } = res;
      
      const formattedList = list.map(item => ({
        ...item,
        create_time: this.formatTime(item.create_time)
      }));
      
      const newList = isLoadMore ? [...this.data.list, ...formattedList] : formattedList;
      
      this.setData({ 
        list: newList,
        pageNum: pageNum,
        pageSize: pageSize,
        total: total,
        hasMore: Number(pageNum) * Number(pageSize) < Number(total),
        isLoading: false
      }, () => {
        // 数据更新后，重新执行一次过滤，保证搜索结果同步
        this.doFilter(this.data.searchKeyword);
      });
      
      wx.hideLoading();
    } catch (err) {
      console.error('获取公告列表失败', err);
      wx.hideLoading();
      wx.showToast({ title: err.msg || '获取公告失败', icon: 'none' });
      if (isLoadMore) this.setData({ pageNum: this.data.pageNum - 1 });
      else this.setData({ list: [], hasMore: false });
      this.setData({ isLoading: false });
    }
  },

  // 🔍 实时搜索输入
  onSearchInput(e) {
    const keyword = e.detail.value;
    this.setData({ searchKeyword: keyword });
    this.doFilter(keyword);
  },

  // 🔍 过滤逻辑
  doFilter(keyword) {
    const { list } = this.data;
    if (!keyword.trim()) {
      this.setData({ filteredList: list });
      return;
    }
    const filtered = list.filter(item =>
      (item.title && item.title.includes(keyword)) ||
      (item.content && item.content.includes(keyword))
    );
    this.setData({ filteredList: filtered });
  },

  // ✅ 清空搜索
  clearSearch() {
    this.setData({
      searchKeyword: '',
      filteredList: this.data.list
    });
  },

  // 下拉刷新
  onPullDownRefresh() {
    this.setData({ pageNum: 1, hasMore: true, searchKeyword: '' });
    this.getNoticeList(false).finally(() => {
      wx.stopPullDownRefresh();
    });
  },

  // 上拉加载更多
  onReachBottom() {
    if (!this.data.hasMore) {
      wx.showToast({ title: '已加载全部数据', icon: 'none' });
      return;
    }
    const newPageNum = this.data.pageNum + 1;
    this.setData({ pageNum: newPageNum }, () => {
      this.getNoticeList(true);
    });
  },

  // 时间格式化
  formatTime(timeStr) {
    if (!timeStr) return '';
    const date = new Date(timeStr);
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    const hour = String(date.getHours()).padStart(2, '0');
    const minute = String(date.getMinutes()).padStart(2, '0');
    return `${year}-${month}-${day} ${hour}:${minute}`;
  },

  // 跳转到详情页
  gotoDetail(e) {
    const item = JSON.stringify(e.currentTarget.dataset.item);
    wx.navigateTo({ url: `/pages/notice-detail/notice-detail?item=${item}` });
  },

  // 物业跳转到发布公告页
  gotoPropertyNotice() {
    wx.navigateTo({ url: '/pages/property-notice/property-notice' });
  }
});