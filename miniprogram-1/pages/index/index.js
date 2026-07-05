const app = getApp();

Page({
  data: {
    isProperty: false,
    showCompleteInfoModal: false
  },
  onShow() {
    //  1. 获取全局用户信息和标记
    const userInfo = app.globalData.userInfo || {};
    const needCompleteInfo = app.globalData.needCompleteInfo;
    // 2. 核心判断：仅当需要完善信息 且 无手机号时，才显示弹窗
    const needShowModal = needCompleteInfo && !userInfo.phone;
    // 3. 控制弹窗显示/隐藏
    const role = userInfo.role;
    this.setData({ 
      isProperty: role === 'property',  // 👈 这才是对的
      showCompleteInfoModal: needShowModal
    });
    // 4. 重置标记，避免重复弹窗
    if (needShowModal) {
      app.globalData.needCompleteInfo = false;
    }
    if (typeof this.getTabBar === 'function' && this.getTabBar()) {
      this.getTabBar().setData({
        selected: 0
      });
      this.getTabBar().initTabBar();
    };
    this.checkPendingBill();
  },

  onLoad() {
    // 每月1日清除弹窗标记的逻辑
    const now = new Date();
    if (now.getDate() === 1) {
      wx.removeStorageSync('billReminded');
    }
  },
  gotoRepair() { 
    wx.switchTab({ url: '/pages/repair/repair' }); 
  },
  gotoNotice() {
    wx.switchTab({ url: '/pages/notice/notice' });
  },
  gotoComplaint() { 
    wx.navigateTo({ url: '/pages/complaint/complaint' }); 
  },
  gotoPropertyDashboard() { 
    wx.navigateTo({ url: '/pages/property-dashboard/property-dashboard' }); 
  },
  gotoPropertyNotice() { 
    wx.navigateTo({ url: '/pages/property-notice/property-notice' }); 
  },
  gotoRepairHandle() {
    wx.switchTab({ url: '/pages/property-repair/property-repair'});
  },
  gotoPropertyComplaint() {
    wx.navigateTo({ url: '/pages/property-complaint/property-complaint'});
  },
  gotoPayments(){
    wx.navigateTo({ url: '/pages/payments/payments'});
  },
  gotoGeneratebills(){
    wx.navigateTo({ url: '/pages/generate-bills/generate-bills'})
  },
  gotoAdResetPwd(){
    wx.navigateTo({
      url: '/pages/admin-reset-pwd/admin-reset-pwd'
    })
  },
  gotoVehicle(){
    wx.navigateTo({
      url: '/pages/vehicle/vehicle'
    })
  },
  gotoVehicleManage(){
    wx.navigateTo({
      url: '/pages/property-parking-manage/property-parking-manage'
    })
  },
  gotoVehicleCheck(){
    wx.navigateTo({
      url: '/pages/property-vehicle-check/property-vehicle-check'
    })
  },
  gotoMyInfoPage() {
    this.setData({ showCompleteInfoModal: false });
    wx.navigateTo({
      url: '/pages/my-info/my-info'
    });
  },
  // 点击弹窗"取消"：关闭弹窗
  closeCompleteInfoModal() {
    this.setData({ showCompleteInfoModal: false });
  },
  // 检测业主待缴账单并弹窗
  async checkPendingBill() {
    // 1. 获取当前用户信息
    const userInfo = app.globalData.userInfo || wx.getStorageSync('userInfo');
    const token = app.globalData.token || wx.getStorageSync('token');
  
    // 2. 仅对业主角色生效，且避免重复弹窗
    if (userInfo?.role !== 'owner') return;
    // 用本地缓存标记“是否已弹窗”，避免每次进入首页都弹
    const hasReminded = wx.getStorageSync('billReminded');
    if (hasReminded) return;
  
    // ===== 新增：月中/月底日期判断逻辑 =====
    const now = new Date();
    const currentDay = now.getDate(); // 当前日期（1-31）
    const currentMonth = now.getMonth() + 1; // 当前月份（1-12）
    // 获取当月最后一天（兼容2月/30天/31天月份）
    const lastDayOfMonth = new Date(now.getFullYear(), currentMonth, 0).getDate();
  
    // 定义触发区间：月中（14-16日） + 月底（最后2天）
    const isMidMonth = currentDay >= 14 && currentDay <= 16; // 月中
    const isEndMonth = currentDay >= lastDayOfMonth - 1; // 月底（最后2天）
    // 非触发时间 → 直接返回，不弹窗
    if (!isMidMonth && !isEndMonth) return;
    // =======================================
  
    try {
      // 3. 调用接口查询待缴账单（或直接用登录时后端返回的hasPendingBill）
      // 方式1：复用登录时的hasPendingBill（更高效，无需额外请求）
      const hasPendingBill = app.globalData.hasPendingBill;
      
      // 4. 有待缴账单则弹窗
      if (hasPendingBill) {
        wx.showModal({
          title: `${currentMonth}月缴费提醒`, // 新增：显示当前月份，更友好
          content: '您有未缴纳的物业账单，请及时处理！',
          confirmText: '立即缴费',
          cancelText: '稍后处理',
          mask: true,
          success: (modalRes) => {
            // 标记“已弹窗”，避免重复触发
            wx.setStorageSync('billReminded', true);
            
            if (modalRes.confirm) {
              // 跳转到缴费页面
              wx.navigateTo({ url: '/pages/payments/payments' });
            }
          }
        });
      }
    } catch (err) {
      console.error('检测待缴账单异常', err);
    }
  }
});
