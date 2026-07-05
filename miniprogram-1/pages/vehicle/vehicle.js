// 先确认路径！！如果你的utils在根目录，这个路径是对的；如果不对，自行调整层级
const request = require('../../utils/request.js');
const { formatTime } = require('../../utils/util.js');

Page({
  data: {
    // ========== Tab切换控制 ==========
    currentTab: 0, // 0=我的车辆，1=停车缴费，2=停车记录

    // ========== 我的车辆模块 ==========
    vehicleList: [],
    isLoading: false,
    showAddModal: false,
    carNumber: '',

    // ========== 停车缴费模块 ==========
    payCarNumber: '',
    unpaidList: [],
    isSearch: false,

    // ========== 停车记录模块 ==========
    recordList: [],
    recordPageNum: 1,
    recordPageSize: 10,
    recordHasMore: true,
    isLoadingRecord: false
  },

  // 页面加载完成就执行
  onLoad() {
    console.log('页面加载，当前Tab', this.data.currentTab);
    this.getMyVehicles();
  },

  onShow() {
    console.log('页面显示');
    // 切换页面回来，刷新当前Tab的数据
    if (this.data.currentTab === 0) {
      this.getMyVehicles();
    } else if (this.data.currentTab === 2) {
      this.setData({ recordList: [], recordPageNum: 1, recordHasMore: true }, () => {
        this.getMyRecords(false);
      });
    }
  },

  // ==================== Tab切换核心方法 ====================
  onTabChange(e) {
    const tab = Number(e.currentTarget.dataset.tab); // 转成数字，避免字符串和数字判断错误
    console.log('切换Tab到', tab);
    this.setData({ currentTab: tab });
    
    // 切换到对应tab时，加载对应数据
    if (tab === 1) {
      // 切换到停车缴费，重置状态
      this.setData({ payCarNumber: '', unpaidList: [], isSearch: false });
    } else if (tab === 2) {
      // 切换到停车记录，加载列表
      this.setData({ recordList: [], recordPageNum: 1, recordHasMore: true }, () => {
        this.getMyRecords(false);
      });
    }
  },

  // ==================== 【我的车辆】模块逻辑 ====================
  async getMyVehicles() {
    this.setData({ isLoading: true });
    try {
      console.log('请求我的车辆列表');
      const res = await request.get('/vehicle/my-list');
      console.log('车辆列表返回', res);
      
      // 兼容不同的返回结构
      const list = res.data || res || [];
      this.setData({ vehicleList: list });
    } catch (err) {
      console.error('获取车辆信息失败', err);
      wx.showToast({ title: '获取车辆信息失败', icon: 'none' });
    } finally {
      this.setData({ isLoading: false });
    }
  },

  // 解绑车辆
  async unbindVehicle(e) {
    const id = e.currentTarget.dataset.id;
    wx.showModal({
      title: '确认解绑',
      content: '确定要解绑该车辆吗？',
      success: async (res) => {
        if (res.confirm) {
          try {
            await request.post(`/vehicle/unbind/${id}`);
            wx.showToast({ title: '解绑成功' });
            this.getMyVehicles();
          } catch (err) {
            wx.showToast({ title: '解绑失败', icon: 'none' });
          }
        }
      }
    });
  },

  // 打开新增弹窗
  openAddModal() {
    this.setData({ showAddModal: true, carNumber: '' });
  },

  // 关闭新增弹窗
  closeAddModal() {
    this.setData({ showAddModal: false });
  },

  // 车牌号输入
  onCarNumberInput(e) {
    this.setData({ carNumber: e.detail.value.toUpperCase() });
  },

  // 提交绑定申请
  async submitBind() {
    const { carNumber } = this.data;
    if (!carNumber.trim()) {
      return wx.showToast({ title: '请输入车牌号', icon: 'none' });
    }
    try {
      wx.showLoading({ title: '提交中...' });
      await request.post('/vehicle/bind', {
        car_number: carNumber,
        car_type: 'private'
      });
      wx.showToast({ title: '提交成功，等待审核' });
      this.closeAddModal();
      this.getMyVehicles();
    } catch (err) {
      console.error(err);
    } finally {
      wx.hideLoading();
    }
  },

  // ==================== 【停车缴费】模块逻辑 ====================
  onPayCarInput(e) {
    this.setData({ payCarNumber: e.detail.value.toUpperCase() });
  },

  async searchUnpaid() {
    const { payCarNumber } = this.data;
    if (!payCarNumber.trim()) {
      return wx.showToast({ title: '请输入车牌号', icon: 'none' });
    }
    try {
      wx.showLoading({ title: '查询中...' });
      const res = await request.get(`/parking/unpaid?car_number=${payCarNumber}`);
      console.log('待缴费记录返回', res);
      
      const list = res.data || res || [];
      this.setData({
        unpaidList: list,
        isSearch: true
      });
    } catch (err) {
      wx.showToast({ title: '查询失败', icon: 'none' });
    } finally {
      wx.hideLoading();
    }
  },

  async payFee(e) {
    const id = e.currentTarget.dataset.id;
    const fee = e.currentTarget.dataset.fee;
    wx.showModal({
      title: '确认支付',
      content: `本次需支付停车费 ${fee} 元`,
      success: async (res) => {
        if (res.confirm) {
          try {
            wx.showLoading({ title: '支付中...' });
            await request.post(`/parking/pay/${id}`);
            wx.showToast({ title: '支付成功' });
            this.searchUnpaid();
          } catch (err) {
            wx.showToast({ title: '支付失败', icon: 'none' });
          } finally {
            wx.hideLoading();
          }
        }
      }
    });
  },

  // ==================== 【停车记录】模块逻辑 ====================
  async getMyRecords(isLoadMore = false) {
    if (this.data.isLoadingRecord) return;
    this.setData({ isLoadingRecord: true });

    try {
      console.log('请求停车记录，页码', this.data.recordPageNum);
      const res = await request.get(`/parking/my-records`, {
        pageNum: this.data.recordPageNum,
        pageSize: this.data.recordPageSize
      });
      console.log('停车记录返回', res);

      if (res.code !== undefined && res.code !== 200) {
        wx.showToast({ title: res.msg || '获取记录失败', icon: 'none' });
        return;
      }

      // 兼容返回结构
      const data = res.data || res;
      const list = data.list || data || [];
      const total = data.total || 0;
      
      // 格式化时间
      const formatList = list.map(item => ({
        ...item,
        enter_time: formatTime(item.enter_time),
        exit_time: item.exit_time ? formatTime(item.exit_time) : ''
      }));

      const newList = isLoadMore ? [...this.data.recordList, ...formatList] : formatList;
      this.setData({
        recordList: newList,
        recordHasMore: this.data.recordPageNum * this.data.recordPageSize < total,
        isLoadingRecord: false
      });
    } catch (err) {
      console.error('获取停车记录失败', err);
      wx.showToast({ title: '获取记录失败', icon: 'none' });
      this.setData({ isLoadingRecord: false });
    }
  },

  // 下拉刷新
  onPullDownRefresh() {
    console.log('下拉刷新，当前Tab', this.data.currentTab);
    if (this.data.currentTab === 0) {
      // 我的车辆刷新
      this.getMyVehicles().finally(() => {
        wx.stopPullDownRefresh();
      });
    } else if (this.data.currentTab === 2) {
      // 停车记录刷新
      this.setData({ recordList: [], recordPageNum: 1, recordHasMore: true }, () => {
        this.getMyRecords(false).finally(() => {
          wx.stopPullDownRefresh();
        });
      });
    } else {
      wx.stopPullDownRefresh();
    }
  },

  // 上拉加载更多
  onReachBottom() {
    if (this.data.currentTab !== 2) return;
    if (!this.data.recordHasMore) {
      wx.showToast({ title: '已加载全部记录', icon: 'none' });
      return;
    }
    this.setData({ recordPageNum: this.data.recordPageNum + 1 }, () => {
      this.getMyRecords(true);
    });
  }
});