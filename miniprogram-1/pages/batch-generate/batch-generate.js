const request = require('../../utils/request');

Page({
  data: {
    // 公共参数
    period: '',              // 账单周期
    billTypeIndex: -1,       // 收费类型索引
    amount: '',              // 金额
    deadline: '',            // 截止日期
    buildingList: '',        // 楼栋号列表（一行一个）
    billTypes: ['物业费', '水费', '电费', '停车费'],
    // 按钮状态
    canGenerate: false,
    // 结果展示
    showResult: false,
    successList: [],
    failList: []
  },

  // 周期选择
  onPeriodChange(e) {
    const period = e.detail.value.substring(0, 7);
    this.setData({ period }, () => this.checkCanGenerate());
  },

  // 类型选择
  onTypeChange(e) {
    this.setData({ billTypeIndex: e.detail.value }, () => this.checkCanGenerate());
  },

  // 金额输入
  onAmountInput(e) {
    let amount = e.detail.value.replace(/[^\d.]/g, '');
    if (amount.indexOf('.') !== -1) {
      amount = amount.substring(0, amount.indexOf('.') + 3);
    }
    this.setData({ amount }, () => this.checkCanGenerate());
  },

  // 截止日期选择
  onDeadlineChange(e) {
    this.setData({ deadline: e.detail.value }, () => this.checkCanGenerate());
  },

  // 楼栋号列表输入
  onBuildingListInput(e) {
    this.setData({ buildingList: e.detail.value }, () => this.checkCanGenerate());
  },

  // 校验是否可以批量生成
  checkCanGenerate() {
    const { period, billTypeIndex, amount, deadline, buildingList } = this.data;
    // 校验条件：所有公共参数+楼栋列表不为空，金额>0
    const isAmountValid = amount && parseFloat(amount) > 0;
    const isTypeValid = billTypeIndex >= 0;
    const hasBuildings = buildingList.trim().split('\n').filter(item => item.trim()).length > 0;
    this.setData({
      canGenerate: period && isTypeValid && isAmountValid && deadline && hasBuildings
    });
  },

  // 批量生成核心逻辑
  async batchGenerateBills() {
    try {
      wx.showLoading({ title: '批量生成中...', mask: true });
      const { period, billTypeIndex, amount, deadline, buildingList } = this.data;
      const type = this.data.billTypes[billTypeIndex];
      
      // 解析楼栋号列表（去空行、去空格）
      const buildings = buildingList.trim().split('\n')
        .map(item => item.trim())
        .filter(item => item);
      
      // 构造批量账单数据
      const bills = buildings.map(building_room => ({
        building_room,
        amount: parseFloat(amount),
        period,
        deadline,
        type
      }));

      // 调用后端批量接口
      const res = await request.post('/bills/batchGenerateBill', { bills }, {
        headers: {
          Authorization: `Bearer ${wx.getStorageSync('token')}`
        }
      });

      // 展示结果
      this.setData({
        showResult: true,
        successList: res.data.successList,
        failList: res.data.failList
      });
    } catch (err) {
      console.error('批量生成失败：', err);
      wx.showToast({
        title: err?.response?.data?.msg || '批量生成失败',
        icon: 'none'
      });
    } finally {
      wx.hideLoading();
    }
  }
});