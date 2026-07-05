// 引入封装的请求工具
const request = require('../../utils/request');

Page({
  data: {
    // 表单数据
    buildingRoom: '',        // 楼栋号
    period: '',              // 账单周期
    billTypeIndex: -1,       // 账单类型索引
    amount: '',              // 金额
    deadline: '',            // 截止日期
    // 账单类型选项
    billTypes: ['物业费', '水费', '电费', '停车费'],
    // 按钮是否可点击（所有必填项填完才启用）
    canGenerate: false
  },

  /**
   * 生命周期函数--监听页面加载
   */
  onLoad(options) {},

  /**
   * 表单输入/选择事件处理
   */
  // 楼栋号输入
  onBuildingRoomInput(e) {
    this.setData({ buildingRoom: e.detail.value }, () => {
      this.checkCanGenerate();
    });
  },

  // 账单周期选择
  onPeriodChange(e) {
    // picker返回的是日期，格式化为 "YYYY-MM" 格式
    const period = e.detail.value.substring(0, 7);
    this.setData({ period }, () => {
      this.checkCanGenerate();
    });
  },

  // 账单类型选择
  onTypeChange(e) {
    this.setData({ billTypeIndex: e.detail.value }, () => {
      this.checkCanGenerate();
    });
  },

  // 金额输入
  onAmountInput(e) {
    // 限制只能输入数字和小数点，且小数点后最多两位
    let amount = e.detail.value.replace(/[^\d.]/g, '');
    if (amount.indexOf('.') !== -1) {
      amount = amount.substring(0, amount.indexOf('.') + 3);
    }
    this.setData({ amount }, () => {
      this.checkCanGenerate();
    });
  },

  // 截止日期选择
  onDeadlineChange(e) {
    this.setData({ deadline: e.detail.value }, () => {
      this.checkCanGenerate();
    });
  },

  /**
   * 校验是否可以生成账单（所有必填项是否填完）
   */
  checkCanGenerate() {
    const { buildingRoom, period, billTypeIndex, amount, deadline } = this.data;
    // 金额需要大于0
    const isAmountValid = amount && parseFloat(amount) > 0;
    const isTypeValid = billTypeIndex >= 0;
    this.setData({
      canGenerate: buildingRoom && period && isTypeValid && isAmountValid && deadline
    });
  },

  /**
   * 生成账单核心逻辑
   */
  async generateBills() {
    try {
      // 1. 加载提示
      wx.showLoading({ title: '生成账单中...', mask: true });

      // 2. 获取表单数据并格式化
      const { buildingRoom, period, billTypeIndex, amount, deadline } = this.data;
      
      //获取选中的收费类型
      const type = this.data.billTypes[billTypeIndex];


      const billData = {
        building_room: buildingRoom.trim(),
        amount: parseFloat(amount),
        period,
        deadline,
        type
      };

      // 3. 调用后端生成账单接口（带管理员Token）
      const res = await request.post('/bills/generateBill', billData, {
        headers: {
          Authorization: `Bearer ${wx.getStorageSync('token')}`
        }
      });

      // 4. 成功提示
      wx.showToast({
        title: res.msg || '账单生成成功',
        icon: 'success',
        duration: 2000
      });

      // 5. 清空表单，重置状态
      this.setData({
        buildingRoom: '',
        period: '',
        billTypeIndex: -1,
        amount: '',
        deadline: '',
        canGenerate: false
      });

    } catch (err) {
      // 错误处理
      console.error('生成账单失败：', err);
      wx.showToast({
        title: err?.response?.data?.msg || err?.msg || '生成失败，请重试',
        icon: 'none',
        duration: 2000
      });
    } finally {
      // 关闭加载提示
      wx.hideLoading();
    }
  },

  /**
   * 批量生成账单（可选功能，预留入口）
   */
  batchGenerateBills() {
    wx.navigateTo({
      url: '/pages/batch-generate/batch-generate',
    })
  }
});