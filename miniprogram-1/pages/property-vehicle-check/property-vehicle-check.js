const request = require('../../utils/request');
const { formatTime } = require('../../utils/util');
Page({
  data: {
    auditList: [],
    pageNum: 1,
    pageSize: 10,
    hasMore: true,
    isLoading: false,
    currentStatus: '' // 筛选状态：''=全部，0=待审核，1=通过，2=驳回
  },

  onShow() {
    this.setData({ pageNum: 1, hasMore: true, auditList: [] });
    this.getAuditList(false);
  },

  // 切换筛选状态
  onStatusChange(e) {
    const status = e.currentTarget.dataset.status;
    this.setData({ currentStatus: status, pageNum: 1, hasMore: true, auditList: [] });
    this.getAuditList(false);
  },

  // 获取审核列表
  async getAuditList(isLoadMore = false) {
    if (this.data.isLoading) return;
    this.setData({ isLoading: true });

    try {
      const res = await request.get('/vehicle/audit-list', {
        pageNum: this.data.pageNum,
        pageSize: this.data.pageSize,
        status: this.data.currentStatus
      });
      const { list, total } = res.data;
      // ✅ 核心：循环格式化每条数据的时间，完美适配你后端返回的ISO字符串
      const formatList = list.map(item => ({
        ...item,
        // 格式化申请时间，自动把带T/Z的ISO时间转成 2026-03-16 15:19
        create_time: formatTime(item.create_time),
        // 格式化审核时间（如果有值的话）
        audit_time: item.audit_time ? formatTime(item.audit_time) : ''
      }));
      
      const newList = isLoadMore ? [...this.data.auditList, ...formatList] : formatList;
      this.setData({
        auditList: newList,
        hasMore: this.data.pageNum * this.data.pageSize < total,
        isLoading: false
      });
    } catch (err) {
      wx.showToast({ title: '获取列表失败', icon: 'none' });
      this.setData({ isLoading: false });
    }
  },

  // 审核通过
  async passAudit(e) {
    const id = e.currentTarget.dataset.id;
    wx.showModal({
      title: '确认通过',
      content: '确定要通过该车辆的绑定申请吗？',
      success: async (res) => {
        if (res.confirm) {
          try {
            await request.post(`/vehicle/audit/${id}`, { status: 1 });
            wx.showToast({ title: '审核通过' });
            this.setData({ pageNum: 1, hasMore: true, auditList: [] });
            this.getAuditList(false);
          } catch (err) {
            wx.showToast({ title: '操作失败', icon: 'none' });
          }
        }
      }
    });
  },

  // 审核驳回
  async rejectAudit(e) {
    const id = e.currentTarget.dataset.id;
    wx.showModal({
      title: '驳回申请',
      editable: true,
      placeholderText: '请输入驳回原因',
      success: async (res) => {
        if (res.confirm) {
          const reason = res.content;
          if (!reason.trim()) {
            return wx.showToast({ title: '请输入驳回原因', icon: 'none' });
          }
          try {
            await request.post(`/vehicle/audit/${id}`, { status: 2, reject_reason: reason });
            wx.showToast({ title: '已驳回' });
            this.setData({ pageNum: 1, hasMore: true, auditList: [] });
            this.getAuditList(false);
          } catch (err) {
            wx.showToast({ title: '操作失败', icon: 'none' });
          }
        }
      }
    });
  },

  // 下拉刷新
  onPullDownRefresh() {
    this.setData({ pageNum: 1, hasMore: true, auditList: [] });
    this.getAuditList(false).finally(() => {
      wx.stopPullDownRefresh();
    });
  },

  // 上拉加载更多
  onReachBottom() {
    if (!this.data.hasMore) return;
    this.setData({ pageNum: this.data.pageNum + 1 }, () => {
      this.getAuditList(true);
    });
  }
});