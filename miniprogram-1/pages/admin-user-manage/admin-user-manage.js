const request = require('../../utils/request');
Page({
  data: {
    // 核心数据
    userList: [],
    showEditModal: false,

    // === 编辑弹窗专用配置（和筛选区分开）===
    // 编辑时可选的角色（不含"全部角色"）
    editRoleOptions: ['业主', '物业', '管理员'],
    // 角色显示名 → 数据库字段名 的映射（核心映射，唯一来源）
    roleMap: {
      '业主': 'owner',
      '物业': 'property',
      '管理员': 'admin'
    },
    // 编辑表单数据
    editForm: {
      id: null,
      username: '',
      building: '',
      room: '',
      role: '', // 数据库字段值：owner/property/admin
      roleIndex: 0, // 在 editRoleOptions 中的索引
      propertyId: null, // 分配的物业ID
      propertyIndex: 0 // 在 propertyList 中的索引
    },

    // === 筛选/搜索/分页配置（和编辑区分开）===
    searchKey: '',
    // 楼栋筛选
    buildingList: ['全部楼栋', '1栋', '2栋', '3栋', '4栋', '5栋'],
    buildingIndex: 0,
    // 角色筛选（包含"全部角色"）
    roleFilterOptions: ['全部角色', '业主', '物业', '管理员'],
    roleFilterIndex: 0,
    // 分页
    currentPage: 1,
    pageSize: 10,
    totalPage: 1,
    totalCount: 0,

    // === 物业分配选项 ===
    propertyList: [], // 显示用：['未分配', '物业A', '物业B']
    propertyMap: {}    // 映射：{ '物业A': 3 }
  },

  // --- 生命周期 ---
  onLoad() {
    this.getUserList();
    this.getPropertyList();
  },
  onShow(){
    if (this.getTabBar()) {
      this.getTabBar().refreshTabBar();
    }
    this.setData({
      searchKey: '',
      userList: []
    })
  },
  // --- 物业列表获取（分配用）---
  async getPropertyList() {
    try {
      const res = await request.get('/admin/property/distribute');
      if (res.code === 200) {
        const propertyList = res.data || [];
        // 过滤掉当前用户自己（假设当前管理员 id 存在于 app.globalData.userInfo.id）
        const currentUserId = getApp().globalData.userInfo.id;
        const filteredProperties = propertyList.filter(p => p.id !== currentUserId);
        
        // 构造显示用的数组（第一项为"未分配"）
        const displayList = ['未分配', ...filteredProperties.map(p => p.username)];
        const propertyMap = {};
        propertyList.forEach(p => {
          propertyMap[p.username] = p.id;
        });
        this.setData({
          propertyList: displayList,
          propertyMap: propertyMap
        });
      }
    } catch (err) {
      console.error('获取物业列表失败', err);
    }
  },

  // --- 用户列表（筛选+分页）---
  async getUserList() {
    try {
      wx.showLoading({ title: '加载中...' });
      const query = [];
      query.push(`page=${this.data.currentPage}`);
      query.push(`size=${this.data.pageSize}`);

      if (this.data.searchKey) {
        query.push(`keyword=${encodeURIComponent(this.data.searchKey)}`);
      }
      if (this.data.buildingIndex !== 0) {
        query.push(`building=${encodeURIComponent(this.data.buildingList[this.data.buildingIndex])}`);
      }
      if (this.data.roleFilterIndex !== 0) {
        const roleName = this.data.roleFilterOptions[this.data.roleFilterIndex];
        const roleValue = this.data.roleMap[roleName];
        if (roleValue) {
          query.push(`role=${encodeURIComponent(roleValue)}`);
        }
      }

      const queryString = query.join('&');
      const url = `/admin/list?${queryString}`;
      console.log('✅ 请求 URL:', url);
      const res = await request.get(url);

      if (res.code === 200) {
        this.setData({
          userList: res.data.list || [],
          totalCount: res.data.total || 0,
          totalPage: Math.ceil((res.data.total || 0) / this.data.pageSize)
        });
      }
    } catch (err) {
      wx.showToast({ title: '获取用户列表失败', icon: 'none' });
    } finally {
      wx.hideLoading();
    }
  },

  // --- 搜索/筛选/分页 ---
  onSearchInput(e) {
    this.setData({ searchKey: e.detail.value });
  },
  handleSearch() {
    this.setData({ currentPage: 1 });
    this.getUserList();
  },
  onBuildingChange(e) {
    this.setData({ buildingIndex: e.detail.value, currentPage: 1 });
    this.getUserList();
  },
  onRoleFilterChange(e) {
    this.setData({ roleFilterIndex: e.detail.value, currentPage: 1 });
    this.getUserList();
  },
  handlePrev() {
    if (this.data.currentPage > 1) {
      this.setData({ currentPage: this.data.currentPage - 1 });
      this.getUserList();
    }
  },
  handleNext() {
    if (this.data.currentPage < this.data.totalPage) {
      this.setData({ currentPage: this.data.currentPage + 1 });
      this.getUserList();
    }
  },
  onStatusChange(e) {
    this.setData({
      'editForm.status': e.detail.value ? 1 : 0
    });
  },

  // --- 编辑弹窗相关 ---
  handleEdit(e) {
    const id = e.currentTarget.dataset.id;
    const user = this.data.userList.find(u => u.id === id);
    // 计算角色在 editRoleOptions 中的索引
    const roleIndex = this.data.editRoleOptions.findIndex(
      r => this.data.roleMap[r] === user.role
    );
    // 计算物业分配索引
    let propertyIndex = 0;
    if (user.property_id) {
      const propertyName = Object.keys(this.data.propertyMap).find(
        key => this.data.propertyMap[key] === user.property_id
      );
      if (propertyName) {
        propertyIndex = this.data.propertyList.indexOf(propertyName);
      }
    }
    this.setData({
      showEditModal: true,
      editForm: {
        id: user.id,
        username: user.username,
        building: user.building || '',
        room: user.room || '',
        role: user.role,
        roleIndex: roleIndex !== -1 ? roleIndex : 0,
        propertyId: user.property_id || null,
        propertyIndex: propertyIndex,
        status: user.status ?? 1 
      }
    });

  },
  onInputEdit(e) {
    const field = e.currentTarget.dataset.field;
    this.setData({ [`editForm.${field}`]: e.detail.value });
  },
  onRoleChangeEdit(e) {
    const index = e.detail.value;
    const roleName = this.data.editRoleOptions[index];
    const role = this.data.roleMap[roleName];
    console.log('角色选择:', index, roleName, role);
    this.setData({
      'editForm.roleIndex': index,
      'editForm.role': role
    });
  },
  onPropertyChangeEdit(e) {
    const index = e.detail.value;
    let propertyId = null;
    if (index > 0) {
      const propertyName = this.data.propertyList[index];
      propertyId = this.data.propertyMap[propertyName];
    }
    this.setData({
      'editForm.propertyIndex': index,
      'editForm.propertyId': propertyId
    });
  },

  // 提交按钮
  async confirmEdit() {
    const { id, username, building, room, role, propertyId } = this.data.editForm;
    // 直接从 data 里取，或者给一个明确的默认值
    const status = this.data.editForm.status ?? 1; 
    console.log('提交参数:', { id, username, building, room, role, propertyId, status });
    try {
      const res = await request.put('/admin/update', {
        id,
        username,
        building,
        room,
        role, // 直接使用当前 editForm.role（会是 'owner' 或 'property' 或 'admin'）
        propertyId,
        status
      });
      if (res.code === 200) {
        wx.showToast({ title: '更新成功', icon: 'success' });
        this.closeEditModal();
        this.getUserList();
      }
    } catch (err) {
      wx.showToast({ title: '更新失败', icon: 'none' });
    }
  },
  closeEditModal() {
    this.setData({ showEditModal: false });
  },

  // --- 重置密码/删除 ---
  handleResetPwd(e) {
    const id = e.currentTarget.dataset.id;
    wx.showModal({
      title: '重置密码',
      content: '确定要将该用户密码重置为 123456 吗？',
      success: async (res) => {
        if (res.confirm) {
          try {
            const res = await request.post('/admin/reset-pwd', {
              id, newPassword: '123456'
            });
            if (res.code === 200) {
              wx.showToast({ title: '重置成功', icon: 'success' });
            }
          } catch (err) {
            wx.showToast({ title: '重置失败', icon: 'none' });
          }
        }
      }
    });
  },
  handleDelete(e) {
    const id = e.currentTarget.dataset.id;
    wx.showModal({
      title: '删除用户',
      content: '确定要删除该用户吗？此操作不可恢复！',
      success: async (res) => {
        if (res.confirm) {
          try {
            const res = await request.delete(`/admin/delete/${id}`);
            if (res.code === 200) {
              wx.showToast({ title: '删除成功', icon: 'success' });
              this.getUserList();
            }
          } catch (err) {
            wx.showToast({ title: '删除失败', icon: 'none' });
          }
        }
      }
    });
  }
});