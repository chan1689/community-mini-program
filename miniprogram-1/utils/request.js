const app = getApp();
const baseUrl = 'http://localhost:3000/api';

// 全局默认超时时间（15秒）
const DEFAULT_TIMEOUT = 15000;

// 存储所有活跃请求的 CancelToken，用于页面卸载时取消
const pendingRequests = new Map();

const request = (options) => {
  // 拼接完整 URL
  options.url = baseUrl + options.url;

  // 生成唯一请求标识
  const requestKey = `${options.method || 'GET'}:${options.url}`;

  // 基础请求头
  const header = {
    'Content-Type': 'application/json'
  };
  // 🌟 核心修复：Token 优先级调整 + 格式校验
  // 1. 优先从 Storage 获取 Token（兼容全局数据未同步的情况）
  // 2. 统一格式：Bearer + 空格 + Token
  let token = wx.getStorageSync('token') || app.globalData.token;
  token = token && token !== 'null' ? token.trim() : '';

  // 登录/注册接口不需要携带 token
  const isAuthApi = options.url.includes('/auth/login') || options.url.includes('/auth/register');
  if (!isAuthApi && token) {
    // 确保 Bearer 格式正确（避免重复拼接）
    header['Authorization'] = token.startsWith('Bearer ') ? token : `Bearer ${token}`;
  }
  options.header = header;

  // 设置默认超时时间
  options.timeout = options.timeout || DEFAULT_TIMEOUT;

  return new Promise((resolve, reject) => {
    // 创建 CancelToken
    const cancelToken = {
      token: Symbol('cancelToken'),
      cancel: (msg = '请求已取消') => {
        pendingRequests.delete(requestKey);
        reject(new Error(msg));
      }
    };
    pendingRequests.set(requestKey, cancelToken);

    wx.request({
      ...options,
      success(res) {
        pendingRequests.delete(requestKey);
        if (res.statusCode >= 200 && res.statusCode < 300) {
          resolve(res.data);
        } else if (res.statusCode === 401) {
          wx.showToast({ title: '登录过期，请重新登录', icon: 'none' });
          app.logout();
          reject(res.data);
        } else {
          wx.showToast({ title: res.data?.msg || '请求失败', icon: 'none' });
          reject(res.data);
        }
      },
      fail(err) {
        pendingRequests.delete(requestKey);
        console.log('请求发送失败：', err);
        // 区分超时和其他网络错误
        if (err.errMsg.includes('timeout')) {
          wx.showToast({ title: '请求超时，请稍后再试', icon: 'none' });
        } else {
          wx.showToast({ title: '网络异常，请稍后再试', icon: 'none' });
        }
        reject(err);
      }
    });
  });
};

// 取消所有活跃请求
const cancelAllRequests = () => {
  pendingRequests.forEach((cancelToken) => {
    cancelToken.cancel('页面已卸载，取消所有请求');
  });
  pendingRequests.clear();
};

module.exports = {
  baseUrl,
  get: (url, data, options = {}) => request({ url, data, method: 'GET', ...options }),
  post: (url, data, options = {}) => request({ url, data, method: 'POST', ...options }),
  put: (url, data, options = {}) => request({ url, data, method: 'PUT', ...options }),
  delete: (url, data, options = {}) => request({ url, data, method: 'DELETE', ...options }),
  cancelAllRequests
};