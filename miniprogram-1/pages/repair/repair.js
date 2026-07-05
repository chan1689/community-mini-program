const app = getApp();
const request = require('../../utils/request');
const util = require('../../utils/util');

Page({
  data: {
    activeTab: 0,
    title: '',
    content: '',
    phone: '',
    list: [],
    imageList: [], // 存储已上传的图片URL
    pageNum: 1,      // 当前页码
    pageSize: 10,    // 每页条数（后端返回的全局配置值）
    total: 0,        // 总记录数
    hasMore: true,   // 是否还有更多数据（用于下拉加载）
    isLoading: false // 新增：防止重复请求
  },
  onShow() {
    this.setData({
      pageNum: 1,
      hasMore: true,
      List: []
    });
    this.getRepairList(false);
    if (typeof this.getTabBar === 'function' && this.getTabBar()) {
      this.getTabBar().setData({
        selected: 2
      });
      this.getTabBar().initTabBar();
    }
  },
  onLoad() {
    this.getRepairList(false);
  },
  switchTab(e) {
    console.log('点击了标签，索引是：', e.currentTarget.dataset.index); // 新增日志，验证点击是否触发
    const index = parseInt(e.currentTarget.dataset.index);
    this.setData({ activeTab: index }, () => {
      // 用setData的回调函数，确保activeTab更新后再执行列表请求
      if (index === 1) {
        console.log('准备调用getRepairList'); // 新增日志
        this.getRepairList();
      }
    });
  },
  onTitleInput(e) { this.setData({ title: e.detail.value }); },
  onContentInput(e) { this.setData({ content: e.detail.value }); },
  onPhoneInput(e) { this.setData({ phone: e.detail.value }); },

  chooseImage() {
    const { imageList } = this.data;
    const maxCount = 3 - imageList.length;

    wx.chooseMedia({
      count: maxCount,
      mediaType: ['image'],
      sourceType: ['album', 'camera'],
      success: async (res) => {
        const tempFiles = res.tempFiles;

        for (const file of tempFiles) {
          try {
            const uploadRes = await this.uploadImage(file.tempFilePath);
            if (uploadRes.success) {
              this.setData({
                imageList: [...this.data.imageList, uploadRes.imageUrl]
              });
            }
          } catch (err) {
            wx.showToast({ title: '图片上传失败', icon: 'none' });
          }
        }
      }
    });
  },

  // 👇 新增：上传图片到服务器
  uploadImage(filePath) {
    return new Promise((resolve, reject) => {
      wx.uploadFile({
        url: 'http://localhost:3000/api/repair/uploadImage', //上传接口地址
        filePath,
        name: 'image',
        header: {
          Authorization: `Bearer ${wx.getStorageSync('token')}`
        },
        success: (res) => {
          const data = JSON.parse(res.data);
          if (data.success) {
            resolve(data);
          } else {
            reject(data.msg);
          }
        },
        fail: (err) => {
          reject('上传失败');
        }
      });
    });
  },

  // 👇 新增：预览图片（点击查看大图）
  previewImage(e) {
    const url = e.currentTarget.dataset.url;
    wx.previewImage({
      urls: this.data.imageList, // 所有图片URL
      current: url // 当前点击的图片
    });
  },

  // 👇 新增：删除图片
  deleteImage(e) {
    const index = e.currentTarget.dataset.index;
    console.log('删除图片', index);
    const { imageList } = this.data;
    imageList.splice(index, 1);
    this.setData({ imageList });
  },

  async onSubmit() {
    const { title, content, phone, imageList } = this.data;
    if (!title || !content || !phone) {
      return wx.showToast({ title: '请填写完整信息', icon: 'none' });
    }
    try {
      wx.showLoading({ title: '提交中...'})
      const res = await request.post('/repair/add', { 
        title, 
        content, 
        phone,
        images: imageList // 传递图片数组
      },{
        headers:{ Authorization: `Bearer ${wx.getStorageSync('token')}`}
      });
      wx.hideLoading();
      wx.showToast({ title: res.msg, icon: 'success' });
      this.setData({ 
        title: '', 
        content: '', 
        phone: '',
        imageUrl: [], 
        activeTab: 1 });
      this.getRepairList();
    } catch (err) { 
      wx.hideLoading();
      wx.showToast({title: err.msg || '提交失败', icon: 'none'})
    }
  },
  async getRepairList(isLoadMore = false) {
    // 防止重复请求（上拉时快速多次触发）
    if (this.data.isLoading) return;
    this.setData({ isLoading: true });
    try {
      // 加载更多时不重复显示loading（避免遮挡）
      if (!isLoadMore) {
        wx.showLoading({ title: '加载中...',mask: true });
      }
      // 直接把 pageNum 拼在 URL 里，绝对不会丢
      const url = `/repair/list?pageNum=${this.data.pageNum}`;

      const res = await request.get(url);
      // 处理返回的分页数据
      const { list, pageNum, pageSize, total } = res.data;
      // 加载更多时拼接数据，否则覆盖数据
      const newList = isLoadMore ? [...this.data.list, ...list] : list;
      this.setData({ 
        list: newList,
        pageNum: pageNum, // 用后端返回的页码，避免前端计算错误
        pageSize: pageSize,
        total: total,
        hasMore: Number(pageNum) * Number(pageSize) < Number(total),
        isLoading: false
      });
      wx.hideLoading();
    } catch (err) {
      console.error('获取工单列表失败：', err);
      wx.hideLoading();
      wx.showToast({ 
        title: err.msg || '获取失败', 
        icon: 'none' 
      });
      if (isLoadMore) {
        this.setData({ pageNum: this.data.pageNum - 1 });
      } else {
        this.setData({ list: [], hasMore: false });
      }
      this.setData({ isLoading: false });
    }
  },
  // 下拉刷新（重置页码重新加载）
  onPullDownRefresh() {
    this.setData({ pageNum: 1, hasMore: true }); // 重置为第1页
    this.getRepairList(false).finally(() => {
      wx.stopPullDownRefresh();
    });
  },

  // 上拉加载更多
  onReachBottom() {
    if (!this.data.hasMore) {
      wx.showToast({ title: '已加载全部数据', icon: 'none' });
      return;
    }
    // 强制页码+1，然后立刻请求
    const newPageNum = this.data.pageNum + 1;
    console.log("【前端】上拉加载，页码变为：", newPageNum);
    this.setData({ pageNum: newPageNum }, () => {
      this.getRepairList(true);
    });
  },
  
  gotoDetail(e) {
    const id = e.currentTarget.dataset.id;
    wx.navigateTo({ url: `/pages/repair-detail/repair-detail?id=${id}` });
  },
  gotoPropertyRepair(){
    wx.navigateTo({ url: '/pages/property-repair/property-repair' });
  }
});