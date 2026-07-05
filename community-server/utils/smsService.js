/**
 * 模拟短信发送（仅打印到控制台）
 * @param {String} phone 接收手机号
 * @param {String} code 6位验证码
 * @returns {Promise} 成功/失败状态
 */
const sendCode = (phone, code) => {
  // 模拟短信发送日志
  console.log(`===== 模拟短信发送 =====`);
  console.log(`手机号：${phone}`);
  console.log(`验证码：${code}`);
  console.log(`有效期：5分钟`);
  console.log(`========================`);
  // 返回成功Promise，模拟异步发送
  return Promise.resolve({
    success: true,
    msg: '验证码发送成功（模拟）'
  });
};

module.exports = { sendCode };