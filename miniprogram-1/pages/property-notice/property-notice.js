const app = getApp();
const request = require('../../utils/request');

Page({
  data: {
    // 表单数据，支持新增和编辑
    formData: {
      id: null,
      title: '',
      content: ''
    },
    // 已发布公告列表
    list: []
  },

  // 页面加载时校验权限并获取公告列表
  onLoad() {
    if (!app.isProperty()) {
      wx.showToast({ title: '无权限访问', icon: 'none' });
      setTimeout(() => wx.navigateBack(), 1500);
      return;
    }
    this.getNoticeList();
  },

  // 页面显示时刷新列表
  onShow() {
    if (app.isProperty()) {
      this.getNoticeList();
    }
  },

  // 获取公告列表
  async getNoticeList() {
    try {
      const res = await request.get('/notice/list');
      this.setData({ list: res.list || [] });
    } catch (err) {
      wx.showToast({ title: err.msg || '获取公告列表失败', icon: 'none' });
      this.setData({ list: [] });
    }
  },

  // 标题输入
  onTitleInput(e) {
    this.setData({
      'formData.title': e.detail.value
    });
  },

  // 内容输入
  onContentInput(e) {
    this.setData({
      'formData.content': e.detail.value
    });
  },

  // 发布/更新公告
  async onPublish() {
    const { id, title, content } = this.data.formData;
    if (!title.trim() || !content.trim()) {
      return wx.showToast({ title: '标题和内容不能为空', icon: 'none' });
    }

    try {
      if (id) {
        // 编辑模式：调用更新接口
        await request.put(`/notice/update/${id}`, { title, content });
        wx.showToast({ title: '更新成功', icon: 'success' });
      } else {
        // 新增模式：调用发布接口
        const res = await request.post('/notice/publish', { 
          title: title,
          content: content 
        });
        console.log('完整响应:', res);
        wx.showToast({ 
          title: `发布成功（${res.pushStatus}）`, 
          icon: 'success' });
      }
      // 清空表单
      this.onCancel();
      // 刷新列表
      this.getNoticeList();
    } catch (err) {
      wx.showToast({ title: err.msg || '操作失败', icon: 'none' });
      console.error(err);
    }
  },

  // 编辑公告
  onEdit(e) {
    const item = e.currentTarget.dataset.item;
    this.setData({
      formData: {
        id: item.id,
        title: item.title,
        content: item.content
      }
    });
    // 滚动到顶部，让用户看到编辑框
    wx.pageScrollTo({ scrollTop: 0 });
  },

  // 删除公告
  async onDelete(e) {
    const id = e.currentTarget.dataset.id;
    const that = this;
    wx.showModal({
      title: '确认删除',
      content: '删除后无法恢复，确定要删除这条公告吗？',
      async success(res) {
        if (res.confirm) {
          try {
            await request.delete(`/notice/delete/${id}`);
            wx.showToast({ title: '删除成功', icon: 'success' });
            that.getNoticeList();
          } catch (err) {
            wx.showToast({ title: err.msg || '删除失败', icon: 'none' });
          }
        }
      }
    });
  },

  // 取消编辑，清空表单
  onCancel() {
    this.setData({
      formData: {
        id: null,
        title: '',
        content: ''
      }
    });
  }
});