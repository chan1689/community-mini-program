const app = getApp();
const request = require('../../utils/request');

Page({
  data: {
    list: [],
    activeTab: 0,
    tabs: ['待处理工单','所有工单'],
    filteredList: [], // 过滤后展示的列表
    searchKeyword: '',// 搜索关键词
    pageNum: 1,
    pageSize: 10,
    total: 0,
    hasMore: true,
    isLoading: false
  },

  onShow() {
    const tabBar = this.getTabBar();
    if (tabBar) {
      tabBar.refreshTabBar();
    }
    if (!app.isProperty()) {
      wx.showToast({ title: '无权限访问', icon: 'none' });
      wx.navigateBack();
    } else {
      this.setData({
        searchKeyword: '',
        filteredList: []
      })
      this.getRepairList();
    }
  },

  //切换标签
  onChangeTab(e){
    const index = Number(e.currentTarget.dataset.index);
    this.setData({ 
      activeTab: index,
      searchKeyword: '',
    });
    this.getRepairList();
  },

  async getRepairList() {
    try {
      wx.showLoading({
        title: '加载中',
      })
      let res;
      if( this.data.activeTab === 0 ){
        //显示待处理工单
        res = await request.get('/repair/property/list');
      }else{
        //显示所有工单
        res = await request.get('/repair/property/all');
      }
      const list = res.data || [];
      this.setData({
        list: list,
        filteredList: list  // 默认展示全部
      });
      wx.hideLoading();
    } catch (err) { 
      console.error('获取工单列表失败',err); 
      wx.hideLoading();
      wx.showToast({
        title: err.msg || '获取失败', icon: 'none'
      })
      this.setData({list: []});
    }
  },
  onSearchInput(e) {
    const keyword = e.detail.value;
    this.setData({ searchKeyword: keyword });
    this.doFilter(keyword);
  },

  // 过滤：标题 / 内容 / 业主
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

  // 清空搜索
  clearSearch() {
    this.setData({
      searchKeyword: '',
      filteredList: this.data.list
    });
  },
  gotoHandle(e) {
    const item = e.currentTarget.dataset.item;
    // 👇 确保把 username 也编码进去（如果列表页有 username 字段）
  const url = `/pages/property-repair-handle/property-repair-handle?id=${item.id}&username=${encodeURIComponent(item.username || '未知业主')}`;
  wx.navigateTo({ url: url });
  }
});