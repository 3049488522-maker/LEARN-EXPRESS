var express = require("express");
var router = express.Router();
var fs = require('fs');
var path = require('path');
const { accountList } = require("./mock-data");

// 用户数据文件路径
const usersFilePath = path.join(__dirname, '../../data/users.json');

// 读取用户数据
function getUsers() {
  try {
    const data = fs.readFileSync(usersFilePath, 'utf8');
    return JSON.parse(data);
  } catch (error) {
    console.error('读取用户数据失败:', error);
    return [];
  }
}

// 保存用户数据
function saveUsers(users) {
  try {
    fs.writeFileSync(usersFilePath, JSON.stringify(users, null, 2), 'utf8');
    return true;
  } catch (error) {
    console.error('保存用户数据失败:', error);
    return false;
  }
}

/* Token验证中间件 */
function verifyToken(req, res, next) {
  // 从请求头获取token
  const authHeader = req.headers.authorization;
  if (!authHeader) {
    return res.status(401).json({
      success: false,
      message: '未提供认证令牌'
    });
  }
  
  // 提取token（假设格式为 "Bearer token_value"）
  const token = authHeader.split(' ')[1];
  if (!token) {
    return res.status(401).json({
      success: false,
      message: '认证令牌格式错误'
    });
  }
  
  // 简单的token验证逻辑（实际项目中应使用更安全的验证方法）
  // 检查token格式是否正确
  if (!token.startsWith('token_')) {
    return res.status(401).json({
      success: false,
      message: '无效的认证令牌'
    });
  }
  
  // 从token中提取用户ID
  const parts = token.split('_');
  if (parts.length !== 4) {
    return res.status(401).json({
      success: false,
      message: '无效的认证令牌格式'
    });
  }
  
  const userId = parts[1];
  
  // 验证用户是否存在
  const users = getUsers();
  const user = users.find(u => u.id.toString() === userId);
  
  if (!user) {
    return res.status(401).json({
      success: false,
      message: '用户不存在或令牌已过期'
    });
  }
  
  // 将用户信息存储到请求对象中，以便后续使用
  req.user = { id: user.id, account: user.account, name: user.name };
  
  next();
}

/* 渲染登录页面 */
router.get("/login", function (req, res, next) {
  res.render("login", { title: "登录" });
});

/* 渲染注册页面 */
router.get("/register", function (req, res, next) {
  res.render("register", { title: "注册" });
});

/* 渲染用户列表页面 */
router.get("/userlist", function (req, res, next) {
  res.render("userlist", { title: "用户列表" });
});

/* 获取用户列表数据接口 */
router.get("/api/userlist", verifyToken, function (req, res, next) {
  const users = getUsers();
  // 不返回密码信息
  const usersWithoutPwd = users.map(user => ({
    id: user.id,
    account: user.account,
    name: user.name
  }));
  res.json(usersWithoutPwd);
});

/* 注册接口 */
router.post("/register", function (req, res, next) {
  const { account, pwd, name } = req.body;
  
  // 验证必填字段
  if (!account || !pwd || !name) {
    return res.json({
      success: false,
      message: '请填写所有必填字段'
    });
  }
  
  // 读取现有用户数据
  const users = getUsers();
  
  // 检查账号是否已存在
  const existingUser = users.find(user => user.account === account);
  if (existingUser) {
    return res.json({
      success: false,
      message: '账号已存在'
    });
  }
  
  // 创建新用户
  const newUser = {
    account,
    pwd,
    name,
    id: Date.now() // 使用时间戳作为临时ID
  };
  
  // 添加到用户列表
  users.push(newUser);
  
  // 保存到文件
  if (saveUsers(users)) {
    res.json({
      success: true,
      message: '注册成功',
      user: { id: newUser.id, account: newUser.account, name: newUser.name }
    });
  } else {
    res.json({
      success: false,
      message: '注册失败，请稍后重试'
    });
  }
});

/* 生成简单的token（实际项目中应使用更安全的方法） */
function generateToken(user) {
  // 简单生成token，实际项目中应使用JWT等安全方式
  const timestamp = Date.now();
  const random = Math.random().toString(36).substr(2, 9);
  return `token_${user.id}_${timestamp}_${random}`;
}

/* 登录接口 */
router.post("/login", function (req, res, next) {
  const { account, pwd } = req.body;
  
  // 验证必填字段
  if (!account || !pwd) {
    return res.json({
      success: false,
      message: '请填写账号和密码'
    });
  }
  
  // 读取用户数据
  const users = getUsers();
  
  // 查找用户并验证密码
  const user = users.find(u => u.account === account && u.pwd === pwd);
  
  if (user) {
    // 生成token
    const token = generateToken(user);
    
    // 返回用户信息和token（不返回密码）
    res.json({
      success: true,
      message: '登录成功',
      token: token,
      userInfo: {
        id: user.id,
        account: user.account,
        name: user.name
      }
    });
  } else {
    res.json({
      success: false,
      message: '账号或密码错误'
    });
  }
});

module.exports = router;
