const app = getApp();
const request = require('../../utils/request');

Page({
  data: {
    activeTab: 0,
    currentOwner: {},
    buildingGroup: {},
    pendingBills: [],
    paidBills: []
  },

  onLoad() {
    // 从缓存获取当前登录的业主信息
    let userInfo = app.globalData.userInfo || wx.getStorageSync('userInfo') || {};
    // 兜底：如果用户信息为空，给一个空对象避免报错
    if (!userInfo.id) {
      userInfo = { id: '', name: '', building: '', room: '', phone: '' };
    }
    console.log('当前用户信息：', userInfo);
    console.log('当前用户楼栋/房号：', userInfo.building, userInfo.room);
    this.setData({ currentOwner: userInfo });
    // 加载家庭信息和账单
    this.loadFamilyAndBillData();
  },

  // 加载家庭信息和账单（按图一风格封装）
  async loadFamilyAndBillData() {
    wx.showLoading({ title: '加载中...' });
    try {
      const { currentOwner } = this.data;
      // 拼接楼栋号（备用）
      const buildingRoom = `${currentOwner.building || ''}${currentOwner.room || ''}`;
      this.setData({ buildingNo: buildingRoom});
      console.log('传给后端的 buildingRoom：', buildingRoom); // 👈 新增日志
      // 1. 获取家庭信息（独立 try/catch，不影响账单请求）
      try {
        const familyRes = await request.post('/bills/getFamilyInfo',{buildingRoom});
        console.log('家庭信息接口返回：', familyRes); // 👈 新增日志
        this.setData({
          buildingGroup: familyRes.data || {}
        });
      } catch (err) {
        console.error('获取家庭信息失败', err);
        this.setData({ buildingGroup: {} });
      }
  
      // 2. 获取楼栋账单（后端已从 Token 取 ID，无需传 ownerId）
      const billRes = await request.post('/bills/getBuildingBills',{buildingRoom }); // 移除 { ownerId } 参数
      console.log('账单接口返回：', billRes); // 👈 新增日志
      // 格式化账单数据：处理金额+截止日期
      const pendingBills = (billRes.data?.pendingBills || []).map(item => ({
        ...item,
        // 金额保留两位小数，确保显示规范
        amount: item.amount ? parseFloat(item.amount).toFixed(2) : '0.00',
        // 格式化截止日期为 YYYY-MM-DD
        deadline: item.deadline,
        // 格式化周期+截止日期的显示文本
        periodText: `${item.period} 截止日期：${item.deadline}`
      }));
      
      const paidBills = (billRes.data?.paidBills || []).map(item => ({
        ...item,
        amount: item.amount ? parseFloat(item.amount).toFixed(2) : '0.00',
        deadline: item.deadline,
        period: item.period ? `${item.period}` : '',
        payTime: item.payTime // 已缴账单的支付时间也格式化
      }));
  
      // 更新数据
      this.setData({
        pendingBills,
        paidBills
      });
  
    } catch (err) {
      console.error('加载家庭和账单数据失败', err);
      wx.showToast({
        title: err?.response?.data?.msg || err.msg || '加载数据失败',
        icon: 'none'
      });
      // 错误时置空数据（修复原代码中访问内层变量的问题）
      this.setData({
        buildingGroup: {},
        pendingBills: [],
        paidBills: []
      });
    } finally {
      wx.hideLoading();
    }
  },
  
  // 新增：日期格式化工具函数（放在 loadFamilyAndBillData 同级）
  formatDate(dateStr) {
    if (!dateStr) return '';
    try {
      const date = new Date(dateStr);
      const year = date.getFullYear();
      const month = String(date.getMonth() + 1).padStart(2, '0');
      const day = String(date.getDate()).padStart(2, '0');
      return `${year}-${month}-${day}`;
    } catch (err) {
      console.error('日期格式化失败', err);
      return dateStr; // 格式化失败时返回原字符串，避免页面报错
    }
  },

  // 切换标签
  switchTab(e) {
    this.setData({
      activeTab: parseInt(e.currentTarget.dataset.index)
    });
  },

  // 缴纳物业费（按图一风格封装）
  async payBill(e) {
    const { billId } = e.currentTarget.dataset;
    const { currentOwner } = this.data;

    wx.showModal({
      title: '确认缴费',
      content: `是否支付 ${this.data.buildingGroup.buildingNo} 的物业费？`,
      confirmText: '确认支付',
      success: (res) => {
        if (res.confirm) {
          // 这里的代码可以是异步的
          (async () => {
            try {
              wx.showLoading({ title: '缴费中...' });
              await request.post('/payments/payPropertyBill', { billId });
              await this.loadFamilyAndBillData();
              wx.showToast({ title: '缴费成功', icon: 'success' });
            } catch (err) {
              wx.showToast({ title: err.msg || '缴费失败', icon: 'none' });
            } finally {
              wx.hideLoading();
            }
          })();
        }
      }
    });
  }
});