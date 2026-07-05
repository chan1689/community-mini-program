Page({
  data: {
    item: {}
  },

  onLoad(options) {
    // 接收列表页传递的公告数据
    const item = JSON.parse(options.item);
    this.setData({ item });
  },

  gotoBack() {
    wx.navigateBack();
  }
});