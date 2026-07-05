const bcrypt = require('bcryptjs');

async function test(){
    const password = '123456';
    const salt = await bcrypt.genSalt(10);
    const hashed = await bcrypt.hash(password, salt);
    console.log('加密后的密码：',hashed);

    const isMatch = await bcrypt.compare(password, hashed);
    console.log('密码匹配结果：',isMatch); //应该输出 true
}

test();