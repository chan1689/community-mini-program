const request = require('../../utils/request');

Page({
  data: {
    ownerList: [],
    showDetailModal: false,
    showEditModal: false,
    currentOwner: {},
    // 分页配置
    currentPage: 1,
    pageSize: 10,
    totalCount: 0,
    totalPage: 1,
    // 筛选配置
    searchKey: '',
    buildingList: ['全部楼栋', '1栋', '2栋', '3栋', '4栋', '5栋'],
    buildingIndex: 0,
    editForm: {
      id: null,
      phone: '',
      building: '',
      room: ''
    }
  },
  // 格式化地址为 "X栋XXX室" 格式
  formatAddress(building, room) {
    if (!building || !room) return '暂无地址';
    // 去掉 building 里的"栋"字，再拼接
    const cleanBuilding = building.replace('栋', '');
    return `${cleanBuilding}栋${room}室`;
  },


  onLoad() {
    this.getOwnerList();
  },

  // 获取业主列表（仅物业负责的）
  async getOwnerList() {
    try {
      wx.showLoading({ title: '加载中...' });
      
      // 1. 构造分页+筛选参数（和后端接口对应）
      const query = [];
      query.push(`page=${this.data.currentPage || 1}`); // 默认第1页
      query.push(`size=${this.data.pageSize || 10}`);   // 默认每页10条
      
      // 可选：关键词搜索（如果有搜索框）
      if (this.data.searchKey) {
        query.push(`keyword=${encodeURIComponent(this.data.searchKey)}`);
      }
      // 可选：楼栋筛选（如果有楼栋筛选器）
      if (this.data.buildingIndex !== 0 && this.data.buildingList) {
        const building = this.data.buildingList[this.data.buildingIndex];
        if (building && building !== '全部楼栋') {
          query.push(`building=${encodeURIComponent(building)}`);
        }
      }
      
      // 确认后端接口路径
      const queryString = query.join('&');
      const url = `/user/list?${queryString}`;
      const res = await request.get(url);
      
      if (res.code === 200) {
        // 处理返回数据（适配新接口的返回结构）
        let ownerList = [];
        if (res.data.list) {
          // 新接口返回 { list: [...], total: ... }
          ownerList = res.data.list;
          // 同步分页数据
          this.setData({
            totalCount: res.data.total || 0,
            totalPage: res.data.totalPage || 1
          });
        } else {
          // 兼容旧接口的数组返回
          ownerList = res.data;
        }
        
        // 5. 遍历列表，格式化地址（保留你的原有逻辑）
        const formattedList = ownerList.map(item => {
          return {
            ...item,
            formattedAddress: this.formatAddress(item.building, item.room)
          };
        });
        
        // 6. 更新页面数据
        this.setData({ 
          ownerList: formattedList ,
          totalCount: res.data.total,
          totalPage: Math.ceil(res.data.total / this.data.pageSize)
        });
      }
    } catch (err) {
      console.error('获取业主列表失败:', err);
      wx.showToast({ title: '获取业主列表失败', icon: 'none' });
    } finally {
      wx.hideLoading();
    }
  },
  // 搜索输入
  onSearchInput(e) {
    this.setData({ searchKey: e.detail.value });
  },

  // 搜索触发
  handleSearch() {
    this.setData({ currentPage: 1 }, () => {
      this.getOwnerList();
    });
  },

  // 楼栋筛选
  onBuildingChange(e) {
    this.setData({
      buildingIndex: e.detail.value,
      currentPage: 1
    }, () => {
      this.getOwnerList();
    });
  },

  // 分页控制
  handlePrev() {
    if (this.data.currentPage > 1) {
      this.setData({ currentPage: this.data.currentPage - 1 }, () => {
        this.getOwnerList();
      });
    }
  },

  handleNext() {
    if (this.data.currentPage < this.data.totalPage) {
      this.setData({ currentPage: this.data.currentPage + 1 }, () => {
        this.getOwnerList();
      });
    }
  },

  // 查看业主详情
  async showOwnerDetail(e) {
    const id = e.currentTarget.dataset.id;
    try {
      wx.showLoading({ title: '加载中...' });
      const res = await request.get(`/user/detail/${id}`);
      if (res.code === 200) {
        const formattedAddress = this.formatAddress(res.data.user.building, res.data.user.room);
        this.setData({
          currentOwner: res.data,
          formattedAddress: formattedAddress, 
          showDetailModal: true,
          editForm: {
            id: id,
            phone: res.data.user.phone,
            building: res.data.user.building,
            room: res.data.user.room
          }
        });
      }
    } catch (err) {
      wx.showToast({ title: '获取详情失败', icon: 'none' });
    } finally {
      wx.hideLoading();
    }
  },

  // 关闭详情弹窗
  closeDetailModal() {
    this.setData({ showDetailModal: false });
  },

  // 显示编辑弹窗
  showEditModal() {
    this.setData({ showEditModal: true });
  },

  // 关闭编辑弹窗
  closeEditModal() {
    this.setData({ showEditModal: false });
  },

  // 输入框变化
  onInputChange(e) {
    const field = e.currentTarget.dataset.field;
    this.setData({
      [`editForm.${field}`]: e.detail.value
    });
  },

  // 保存业主信息
  async saveOwnerInfo() {
    const { id, phone, building, room } = this.data.editForm;
    if (!phone || !building || !room) {
      return wx.showToast({ title: '电话/楼栋/房号不能为空', icon: 'none' });
    }

    try {
      wx.showLoading({ title: '保存中...' });
      const res = await request.put('/user/update', this.data.editForm);
      if (res.code === 200) {
        wx.showToast({ title: '保存成功', icon: 'success' });
        this.closeEditModal();
        this.closeDetailModal();
        this.getOwnerList(); // 刷新列表
      }
    } catch (err) {
      wx.showToast({ title: '保存失败', icon: 'none' });
    } finally {
      wx.hideLoading();
    }
  }
});