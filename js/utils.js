/**
 * 工具函数模块 — 提供 XSS 防护、localStorage 封装、管理员认证等通用功能
 * 所有函数均挂载到全局对象 CQ（ChongQing）上，避免污染全局命名空间
 */
(function (window) {
  'use strict';

  var CQ = window.CQ || {};

  /* ==================== XSS 防护 ==================== */
  /**
   * 对用户输入进行 HTML 实体转义，防止 XSS 攻击
   * 将 < > & " ' 转为对应的 HTML 实体
   * @param {string} str - 用户输入的原始字符串
   * @returns {string} 转义后的安全字符串
   */
  CQ.escapeHTML = function (str) {
    if (!str || typeof str !== 'string') { return ''; }
    var div = document.createElement('div');
    div.appendChild(document.createTextNode(str));
    return div.innerHTML;
  };

  /* ==================== localStorage 存储键名常量 ==================== */
  CQ.STORAGE_KEYS = {
    NOTES: 'cq_sticky_notes',       // 便利贴留言数据
    ADMIN_USER: 'cq_admin_user',    // 管理员用户名
    ADMIN_PASS: 'cq_admin_pass',    // 管理员密码
    ADMIN_LOGIN: 'cq_admin_login'   // 管理员登录状态
  };

  /* ==================== localStorage 封装 ==================== */

  /**
   * 安全地从 localStorage 读取并解析 JSON 数据
   * @param {string} key - 存储键名
   * @param {*} fallback - 读取失败或不存在时的默认值
   * @returns {*} 解析后的数据或 fallback
   */
  CQ.storageGet = function (key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      if (raw === null) { return fallback; }
      return JSON.parse(raw);
    } catch (e) {
      return fallback;
    }
  };

  /**
   * 安全地将数据序列化为 JSON 并写入 localStorage
   * @param {string} key - 存储键名
   * @param {*} value - 要存储的数据
   * @returns {boolean} 写入是否成功
   */
  CQ.storageSet = function (key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (e) {
      return false;
    }
  };

  /**
   * 获取当前 localStorage 使用量（估算，单位：字节）
   * @returns {number} 已使用的字节数
   */
  CQ.getStorageUsage = function () {
    var total = 0;
    for (var i = 0; i < localStorage.length; i++) {
      var key = localStorage.key(i);
      var value = localStorage.getItem(key);
      if (key && key.indexOf('cq_') === 0) {
        total += key.length + (value ? value.length : 0);
      }
    }
    // 每个字符约 2 字节（UTF-16）
    return total * 2;
  };

  /**
   * 检查 localStorage 是否接近容量上限
   * localStorage 通常限制为 5MB (5,242,880 bytes)
   * @returns {{ isNearLimit: boolean, usagePercent: number, warningMsg: string }}
   */
  CQ.checkStorageLimit = function () {
    var usage = CQ.getStorageUsage();
    var limit = 5 * 1024 * 1024; // 5MB 上限
    var percent = (usage / limit * 100).toFixed(2);

    var result = {
      isNearLimit: false,
      usagePercent: parseFloat(percent),
      usageBytes: usage,
      limitBytes: limit,
      warningMsg: ''
    };

    // 超过 80% 时发出警告
    if (percent >= 80) {
      result.isNearLimit = true;
      result.warningMsg = '【存储警告】localStorage 已使用 ' + percent + '%（' +
        (usage / 1024 / 1024).toFixed(2) + 'MB / 5MB），请及时清理旧数据。';
    }

    return result;
  };

  /* ==================== 管理员认证 ==================== */

  /**
   * 初始化默认管理员账户（仅在首次使用时）
   * 默认用户名: admin，默认密码: admin123
   */
  CQ.initAdminAccount = function () {
    if (!localStorage.getItem(CQ.STORAGE_KEYS.ADMIN_USER)) {
      localStorage.setItem(CQ.STORAGE_KEYS.ADMIN_USER, 'admin');
    }
    if (!localStorage.getItem(CQ.STORAGE_KEYS.ADMIN_PASS)) {
      localStorage.setItem(CQ.STORAGE_KEYS.ADMIN_PASS, 'admin123');
    }
  };

  /**
   * 验证管理员登录
   * @param {string} username - 输入的用户名
   * @param {string} password - 输入的密码
   * @returns {boolean} 验证是否通过
   */
  CQ.verifyAdmin = function (username, password) {
    var storedUser = localStorage.getItem(CQ.STORAGE_KEYS.ADMIN_USER);
    var storedPass = localStorage.getItem(CQ.STORAGE_KEYS.ADMIN_PASS);
    return username === storedUser && password === storedPass;
  };

  /**
   * 检查当前是否为管理员登录状态
   * @returns {boolean}
   */
  CQ.isAdminLoggedIn = function () {
    return localStorage.getItem(CQ.STORAGE_KEYS.ADMIN_LOGIN) === 'true';
  };

  /**
   * 设置管理员登录状态
   * @param {boolean} status
   */
  CQ.setAdminLoginStatus = function (status) {
    localStorage.setItem(CQ.STORAGE_KEYS.ADMIN_LOGIN, status ? 'true' : 'false');
  };

  /* ==================== 便利贴数据操作 ==================== */

  /**
   * 获取所有便利贴数据
   * @returns {Array} 便利贴数组
   */
  CQ.getNotes = function () {
    return CQ.storageGet(CQ.STORAGE_KEYS.NOTES, []);
  };

  /**
   * 添加一条新便利贴
   * @param {object} note - { author, title, content }
   * @returns {object|null} 添加成功返回完整的 note 对象，失败返回 null
   */
  CQ.addNote = function (note) {
    var notes = CQ.getNotes();
    var newNote = {
      id: Date.now().toString(36) + Math.random().toString(36).substr(2, 6),
      author: CQ.escapeHTML(note.author.trim()),
      title: CQ.escapeHTML(note.title.trim()),
      content: CQ.escapeHTML(note.content.trim()),
      color: CQ.randomNoteColor(),
      rotate: (Math.random() * 10 - 5).toFixed(1), // -5° 到 5° 随机旋转
      createdAt: Date.now()
    };
    notes.unshift(newNote);
    var ok = CQ.storageSet(CQ.STORAGE_KEYS.NOTES, notes);
    return ok ? newNote : null;
  };

  /**
   * 根据 ID 删除一条便利贴
   * @param {string} id
   * @returns {boolean}
   */
  CQ.deleteNote = function (id) {
    var notes = CQ.getNotes();
    var filtered = notes.filter(function (n) { return n.id !== id; });
    if (filtered.length === notes.length) { return false; } // 未找到
    return CQ.storageSet(CQ.STORAGE_KEYS.NOTES, filtered);
  };

  /**
   * 随机选择便利贴背景色（暖色系）
   * @returns {string} CSS 类名后缀
   */
  CQ.randomNoteColor = function () {
    var colors = ['yellow', 'orange', 'pink', 'gold', 'coral'];
    return colors[Math.floor(Math.random() * colors.length)];
  };

  /**
   * 格式化时间为可读字符串
   * @param {number} timestamp
   * @returns {string}
   */
  CQ.formatTime = function (timestamp) {
    var d = new Date(timestamp);
    var pad = function (n) { return n < 10 ? '0' + n : '' + n; };
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) +
      ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
  };

  // 挂载到全局
  window.CQ = CQ;

})(window);
