const request = require('../../utils/request');

Page({
  data: {
    detail: {}
  },

  onLoad(options) {
    const { id } = options;
    if (id) {
      this.getRepairDetail(id);
    }else{
      wx.showToast({ title: '工单ID不存在', icon: 'none'});
    }
  },

  // 获取报修详情
  async getRepairDetail(id) {
    try {
      wx.showLoading({ title: '加载中...' });
      const res = await request.get(`/repair/detail/${id}`, {
        headers: { Authorization: `Bearer ${wx.getStorageSync('token')}` }
      });
      wx.hideLoading();

      const detail = res.data || {};

      // 兜底校验：确保 handle_images 是数组（防止后端解析异常）
      detail.handle_images = Array.isArray(detail.handle_images) ? detail.handle_images : [];

      //提前处理 handle_remark，过滤全空格的情况
      if (detail.handle_remark) {
        const trimedRemark = detail.handle_remark.trim();
        detail.handle_remark = trimedRemark || null;
      }
      this.setData({ detail });
    } catch (err) {
      wx.hideLoading();
      // 优化错误提示：优先取后端返回的 msg，其次取通用提示
      const errMsg = err?.response?.data?.msg || err?.msg || '加载失败';
      wx.showToast({ title: errMsg, icon: 'none' });
      console.error('获取报修详情失败：', err);
    }
  },

  // 图片预览：兼容报修图片和处理图片
  previewImage(e) {
    const url = e.currentTarget.dataset.url;
    const type = e.currentTarget.dataset.type;
    let images = [];

    // 区分预览的是报修图片还是处理图片
    if (type === 'repair') {
      images = this.data.detail.images || [];
    } else if (type === 'handle') {
      images = this.data.detail.handle_images || [];
    }

    if (images.length === 0) return;

    wx.previewImage({
      current: url,  // 当前点击的图片链接
      urls: images   // 所有需要预览的图片链接列表
    });
  }
});