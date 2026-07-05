const app = getApp();
const request = require('../../utils/request');

Page({
  data: {
    repair: {},          // 报修单详情（含图片字段）
    handleRemark: '',    // 处理备注
    handleImages: [],    // 待上传的处理结果图片
    statusOptions: ['处理中', '已完成'],
    statusIndex: 0       // 默认选中“处理中”
  },

  // 监听状态选择器变化
  onStatusChange(e) {
    this.setData({ statusIndex: e.detail.value });
  },

  // 监听处理备注输入
  onRemarkInput(e) {
    this.setData({ handleRemark: e.detail.value });
  },

  // 页面加载：验证权限 + 获取报修单详情（含图片）
  onLoad(options) {
    // 1. 接收列表页传过来的 username
    const { id, username } = options;
    const decodedUsername = username ? decodeURIComponent(username) : '';
    console.log('从列表页传过来的用户名（解码后）:', decodedUsername);
    // 1. 权限校验：仅物业可访问
    if (!app.isProperty()) {
      wx.showToast({ title: '权限不足，仅物业可访问', icon: 'none' });
      setTimeout(() => {
        wx.switchTab({ url: '/pages/index/index' });
      }, 1500);
      return;
    }
    
    // 2. 解析参数（兼容两种传参方式：id 或 item）
    let repairId = '';
    let tempUsername = decodedUsername || ''; // 接收列表页传过来的名字
    if (options.id) {
      // 方式1：直接传递 id（推荐）
      repairId = options.id;
    } else if (options.item) {
      // 方式2：传递完整 item 对象（兼容原有逻辑）
      const repair = JSON.parse(decodeURIComponent(options.item));
      repairId = repair.id;
      // 格式化时间并暂存基础数据
      tempUsername = repair.username || repair.name || ''; // 从 item 里拿用户名
      repair.create_time = this.formatTime(repair.create_time);
    }
    this.setData({
      tempUsername: tempUsername
    });
    // 3. 获取报修单完整详情（含图片）
    if (repairId) {
      this.getRepairDetail(repairId);
    } else {
      wx.showToast({ title: '报修单ID不存在', icon: 'none' });
      setTimeout(() => wx.navigateBack(), 1500);
    }
  },
  onShow() {
    // 先判断 this.options 是否存在，再解构 id
    const { id } = this.options || {};
    if (id) {
      this.getRepairDetail(id);
    }
  },

  // 获取报修单详情（含图片解析）
  async getRepairDetail(id) {
    try {
      wx.showLoading({ title: '加载中...' });
      // 调用物业端详情接口（带权限校验）
      const res = await request.get(`/repair/property/detail/${id}`, {
        headers: { 
          Authorization: `Bearer ${wx.getStorageSync('token')}` }
      });
      wx.hideLoading();

      // 格式化时间 + 确保图片字段是数组
      const repair = res.data || {};
      // 兜底处理：确保状态字段存在
      repair.status = repair.status || '';
      repair.create_time = this.formatTime(repair.create_time);
      repair.images = repair.images ? (Array.isArray(repair.images) ? repair.images : []) : [];
      //处理结果图片数组化
      repair.handle_images = repair.handle_images ? (Array.isArray(repair.handle_images) ? repair.handle_images : []) : [];
      //提前处理 handle_remark，过滤全空格的情况
      if (repair.handle_remark) {
        const trimedRemark = repair.handle_remark.trim();
        repair.handle_remark = trimedRemark ? trimedRemark : null;
      }
      repair.username = this.data.tempUsername || '未知业主';
      this.setData({ repair });
      // 👇 核心：根据后端返回的 status 更新 statusIndex
      const statusOptions = ['处理中', '已完成'];
      const statusIndex = statusOptions.findIndex(item => item === repair.status);
      this.setData({ 
        statusIndex: statusIndex >= 0 ? statusIndex : 0 // 兜底为0（处理中）
      });
    } catch (err) {
      wx.hideLoading();
      wx.showToast({ title: err.msg || '加载报修单失败', icon: 'none' });
      setTimeout(() => wx.navigateBack(), 1500);
    }
  },

  // 选择处理结果图片
  chooseHandleImage() {
    const maxCount = 6 - this.data.handleImages.length;
    if (maxCount <= 0) {
      wx.showToast({ title: '最多上传6张图片', icon: 'none' });
      return;
    }

    wx.chooseMedia({
      count: maxCount,
      mediaType: ['image'],
      sourceType: ['album', 'camera'], // 支持相册/相机
      success: (res) => {
        const tempFiles = res.tempFiles;
        // 批量上传图片
        const uploadTasks = tempFiles.map(file => this.uploadHandleImage(file.tempFilePath));
        Promise.all(uploadTasks).then(urls => {
          // 合并新图片 URL 并更新数据
          this.setData({
            handleImages: [...this.data.handleImages, ...urls]
          });
        }).catch(() => {
          wx.showToast({ title: '图片上传失败', icon: 'none' });
        });
      }
    });
  },

  // 上传图片到服务器（适配你的上传接口）
  uploadHandleImage(filePath) {
    return new Promise((resolve, reject) => {
      wx.uploadFile({
        url: 'http://localhost:3000/api/repair/uploadDoneImage', // 替换为你的图片上传接口
        filePath: filePath,
        name: 'image',
        header: {
          Authorization: `Bearer ${wx.getStorageSync('token')}`
        },
        success: (res) => {
          // 1. 先打印原始响应，便于排查（修复后可删除）
        console.log('图片上传后端原始响应：', res);
        
        // 2. 处理响应数据（兼容后端可能的非 JSON 响应）
        let data;
        try {
          data = JSON.parse(res.data);
        } catch (e) {
          console.error('解析后端响应失败：', e);
          reject(new Error('服务器响应格式错误'));
          return;
        }

        // 3. 匹配后端响应字段（核心修复点）
        if (data.success && data.imageUrl) {
          resolve(data.imageUrl); // 把正确的图片 URL 传递出去
        } else {
          reject(new Error(data.msg || '图片上传失败'));
        }
        },
        fail: (err) => {
          console.error('图片上传网络失败：', err);
          reject(new Error('网络错误，请检查连接'));
        }
      });
    });
  },

  // 删除待上传的图片
  deleteHandleImage(e) {
    const { index } = e.currentTarget.dataset;
    const handleImages = [...this.data.handleImages];
    handleImages.splice(index, 1);
    this.setData({ handleImages });
  },

  // 图片预览：点击图片查看大图
  previewImage(e) {
    const url = e.currentTarget.dataset.url;
    const type = e.currentTarget.dataset.type;
    // 区分是报修图片还是处理结果图片
    let images = [];
    if (type === 'repair') {
      // 点击的是报修图片
      images = this.data.repair.images || [];
    } else if (type === 'handle') {
      // 点击的是处理结果图片
      images = this.data.handleImages || [];
    }
    if (images.length === 0) return;
    
    wx.previewImage({
      urls: images,  // 所有图片URL数组
      current: url   // 当前点击的图片
    });
  },

  // 确认处理报修单
  async confirmHandle() {
    const { repair, handleRemark, handleImages, statusOptions, statusIndex } = this.data;
    const status = statusOptions[statusIndex];

    // 关键：打印日志，确认 status 的值
    console.log('提交的状态:', status);
    console.log('提交的备注:', handleRemark.trim());
    console.log('提交的图片:', handleImages);
    if (!status) {
      return wx.showToast({ title: '请选择工单处理状态', icon: 'none' });
    }
    // 校验：备注不能为空 + 报修单ID存在
    if (!handleRemark.trim()) {
      return wx.showToast({ title: '请输入处理备注', icon: 'none' });
    }
    if (!repair.id) {
      return wx.showToast({ title: '报修单ID异常', icon: 'none' });
    }

    try {
      wx.showLoading({ title: '提交中...' });
      // 调用处理接口
      const res = await request.put(`/repair/property/handle/${repair.id}`,{
          status,
          handleRemark: handleRemark.trim(),
          handleImages: handleImages // 提交处理结果图片
      },
      {
        header: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${wx.getStorageSync('token')}`
        }
      })
      wx.showToast({ title: '工单处理成功', icon: 'success' });
      
      // 重新获取工单详情，刷新页面数据
      await this.getRepairDetail(repair.id);

      // 清空输入框（可选，提升体验）
      this.setData({ handleRemark: '', handleImages: [] });

      setTimeout(() => {
        wx.navigateBack(); // 返回列表页
      }, 1500);
    } catch (err) {
      console.error('后端返回的错误:', err.response?.data || err);
      wx.showToast({ 
        title: err.response?.data?.msg || '工单处理失败', 
        icon: 'none' });
    }
  },

  // 时间格式化工具函数
  formatTime(timeStr) {
    if (!timeStr) return '';
    const date = new Date(timeStr);
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    const hour = String(date.getHours()).padStart(2, '0');
    const minute = String(date.getMinutes()).padStart(2, '0');
    return `${year}-${month}-${day} ${hour}:${minute}`;
  }
});