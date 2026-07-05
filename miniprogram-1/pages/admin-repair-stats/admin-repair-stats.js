const request = require('../../utils/request');

Page({
  data: {
    // 整体统计数据
    stats: {
      total: 0,
      completed: 0,
      processing: 0,
      pending: 0,
      overdue: 0,
      avg_process_hours: 0
    },
    // 状态分布百分比
    statusChart: {
      completed: 0,
      processing: 0,
      pending: 0
    },
    // 月度趋势
    trendData: [],
    // 类型分布
    typeData: []
  },

  onLoad() {
    this.getRepairStats();
  },

  // 获取报修统计数据
  async getRepairStats() {
    try {
      wx.showLoading({ title: '加载统计数据...' });
      const res = await request.get('/repair/stats');
      if (res.code === 200) {
        const { stats, statusChart, trendData, typeData } = res.data;
        // 新增：打印数据到控制台，看真实值
      console.log('状态分布原始数据：', statusChart); 
      console.log('报修总数：', stats.total);
        // 修复：确保状态百分比求和为100%（避免后端计算误差）
        const totalPercent = statusChart.completed + statusChart.processing + statusChart.pending;
        const fixedStatusChart = {
        completed: totalPercent > 0 ? (statusChart.completed / totalPercent) * 100 : 0,
        processing: totalPercent > 0 ? (statusChart.processing / totalPercent) * 100 : 0,
        pending: totalPercent > 0 ? (statusChart.pending / totalPercent) * 100 : 0
      };
      console.log('修复后百分比：', fixedStatusChart); // 打印修复后的值
        this.setData({
          stats,
          statusChart: fixedStatusChart,
          trendData,
          typeData
        });
      }
    } catch (err) {
      console.error('获取统计失败:', err);
      wx.showToast({ title: '加载统计数据失败', icon: 'none' });
    } finally {
      wx.hideLoading();
    }
  }
});