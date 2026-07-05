Component({
  data: {
    selected: 0,
    isSwitching: false, //防抖锁，防止快速连续点击
    "color": "#666",
    "selectedColor": "#2f4154",
    "borderStyle": "black",
    "backgroundColor": "#ffffff",
    list: []
  },

  attached() {

    const app = getApp();
    console.log("1. 全局用户信息:", app.globalData.userInfo);
    console.log("2. 当前用户角色:", app.globalData.userInfo?.role || '未获取到角色');

    this.initTabBar();
    // 兜底：100ms后再检查一次，确保页面栈加载完成
    setTimeout(() => this.initTabBar(), 100);
  },

  methods: {
    initTabBar() {
      // 获取当前页面路径
      const pages = getCurrentPages();
      if (pages.length === 0) return; // 页面栈为空时直接返回
      const currentPage = pages[pages.length - 1];
      const currentRoute = currentPage.route;
      console.log("当前页面:", currentRoute);

      // 获取全局用户信息
      const app = getApp();
      const userRole = app.globalData.userInfo?.role || 'owner';
      console.log("当前角色:", userRole);

      // 根据用户角色生成不同的 tab 列表
      let tabList = [];
      if (userRole === 'admin') {
        tabList = [
          {
            pagePath: "/pages/admin-dashboard/admin-dashboard",
            text: "数据总览",
            iconPath: "/images/admin/data.png",
            selectedIconPath: "/images/admin/data-active.png"
          },
          {
            pagePath: "/pages/admin-user-manage/admin-user-manage",
            text: "用户管理",
            iconPath: "/images/tab/manage.png",
            selectedIconPath: "/images/tab/manage-active.png"
          },
          {
            pagePath: "/pages/admin-community-manage/admin-community-manage",
            text: "小区管理",
            iconPath: "/images/admin/community.png",
            selectedIconPath: "/images/admin/community-active.png"
          },
          {
            pagePath: "/pages/admin-system-setting/admin-system-setting",
            text: "系统设置",
            iconPath: "/images/admin/setting.png",
            selectedIconPath: "/images/admin/setting-active.png"
          },
          {
            pagePath: "/pages/mine/mine",
            text: "我的",
            iconPath: "/images/tab/mine.png",
            selectedIconPath: "/images/tab/mine-active.png"
          }
        ];
      }
      else if (userRole === 'property') {
        tabList = [
          {
            pagePath: "/pages/index/index",
            text: "首页",
            iconPath: "/images/tab/home.png",
            selectedIconPath: "/images/tab/home-active.png"
          },
          {
            pagePath: "/pages/notice/notice",
            text: "公告",
            iconPath: "/images/tab/notice.png",
            selectedIconPath: "/images/tab/notice-active.png"
          },
          {
            pagePath: "/pages/property-repair/property-repair",
            text: "报修",
            iconPath: "/images/tab/repair.png",
            selectedIconPath: "/images/tab/repair-active.png"
          },
          {
            pagePath: "/pages/property-owner-manage/property-owner-manage",
            text: "管理",
            iconPath: "/images/tab/manage.png",
            selectedIconPath: "/images/tab/manage-active.png"
          },
          {
            pagePath: "/pages/mine/mine",
            text: "我的",
            iconPath: "/images/tab/mine.png",
            selectedIconPath: "/images/tab/mine-active.png"
          }
        ];
      } else if(userRole === 'owner'){
        tabList = [
          {
            pagePath: "/pages/index/index",
            text: "首页",
            iconPath: "/images/tab/home.png",
            selectedIconPath: "/images/tab/home-active.png"
          },
          {
            pagePath: "/pages/notice/notice",
            text: "公告",
            iconPath: "/images/tab/notice.png",
            selectedIconPath: "/images/tab/notice-active.png"
          },
          {
            pagePath: "/pages/repair/repair",
            text: "报修",
            iconPath: "/images/tab/repair.png",
            selectedIconPath: "/images/tab/repair-active.png"
          },
          {
            pagePath: "/pages/mine/mine",
            text: "我的",
            iconPath: "/images/tab/mine.png",
            selectedIconPath: "/images/tab/mine-active.png"
          }
        ];
      }

      // 修复核心：路径匹配逻辑（去掉多余的 / 拼接）
      // tabList 的 pagePath 是 /xxx/xxx，currentRoute 是 xxx/xxx，所以要去掉第一个 / 再匹配
      const selectedIndex = tabList.findIndex(item => {
        // 把 tab 的 pagePath 去掉首字符 /，和 currentRoute 对比
        return item.pagePath.slice(1) === currentRoute;
      });

      this.setData({
        list: tabList,
        // 匹配失败时默认选中首页（索引0）
        selected: selectedIndex !== -1 ? selectedIndex : 0
      });
    },

    refreshTabBar() {
      this.initTabBar();
    },

    switchTab(e) {
      // 核心防抖逻辑：快速点击时拦截重复操作
      if (this.data.isSwitching) return;
      const data = e.currentTarget.dataset;
      // 已经是当前页，不重复跳转
      if (data.index === this.data.selected) return;
      // 上锁：标记正在跳转
      this.setData({
        isSwitching: true,
        selected: data.index
      });
      wx.switchTab({ 
        url: data.path,
        success: () => {
          // 跳转成功后刷新状态，确保同步
          setTimeout(() => this.initTabBar(), 50);
        },
        fail: (err) => {
          console.log("跳转失败:", err);
          // 失败后解锁
          this.setData({ isSwitching: false });
        },
        complete: () => {
          // 无论成败，300ms后解锁（给页面加载缓冲）
          setTimeout(() => {
            this.setData({ isSwitching: false });
          }, 300);
        }
      });
    }
  }
});