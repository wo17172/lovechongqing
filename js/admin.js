/**
 * 管理后台页面交互逻辑
 * 功能：管理员登录/登出、修改密码、留言管理、存储状态监控
 */
(function ($, CQ) {
  'use strict';

  /* ==================== 粒子背景动画 ==================== */
  (function () {
    var canvas = document.getElementById('adminCanvas');
    if (!canvas) { return; }
    var ctx = canvas.getContext('2d');
    var particles = [];
    var maxParticles = 60;

    // 调整画布尺寸
    function resize() {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    }
    resize();
    $(window).on('resize', resize);

    // 粒子构造
    function Particle() {
      this.x = Math.random() * canvas.width;
      this.y = Math.random() * canvas.height;
      this.size = Math.random() * 2 + 0.5;
      this.speedX = (Math.random() - 0.5) * 0.4;
      this.speedY = (Math.random() - 0.5) * 0.4;
      var colors = ['rgba(255,45,149,', 'rgba(0,229,255,', 'rgba(179,71,234,'];
      this.color = colors[Math.floor(Math.random() * colors.length)];
      this.alpha = Math.random() * 0.5 + 0.1;
    }

    Particle.prototype.update = function () {
      this.x += this.speedX;
      this.y += this.speedY;
      if (this.x < 0) { this.x = canvas.width; }
      if (this.x > canvas.width) { this.x = 0; }
      if (this.y < 0) { this.y = canvas.height; }
      if (this.y > canvas.height) { this.y = 0; }
      // 透明度脉动
      this.alpha += (Math.random() - 0.5) * 0.02;
      this.alpha = Math.max(0.05, Math.min(0.5, this.alpha));
    };

    Particle.prototype.draw = function () {
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
      ctx.fillStyle = this.color + this.alpha + ')';
      ctx.fill();
    };

    // 初始化粒子
    for (var i = 0; i < maxParticles; i++) {
      particles.push(new Particle());
    }

    function animate() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (var i = 0; i < particles.length; i++) {
        particles[i].update();
        particles[i].draw();
      }
      // 绘制粒子之间的连线（近距离时才画）
      for (i = 0; i < particles.length; i++) {
        for (var j = i + 1; j < particles.length; j++) {
          var dx = particles[i].x - particles[j].x;
          var dy = particles[i].y - particles[j].y;
          var dist = Math.sqrt(dx * dx + dy * dy);
          if (dist < 120) {
            ctx.beginPath();
            ctx.moveTo(particles[i].x, particles[i].y);
            ctx.lineTo(particles[j].x, particles[j].y);
            ctx.strokeStyle = 'rgba(255,45,149,' + (0.08 * (1 - dist / 120)) + ')';
            ctx.lineWidth = 0.5;
            ctx.stroke();
          }
        }
      }
      requestAnimationFrame(animate);
    }

    animate();
  })();

  /* ==================== 初始化管理员账户 ==================== */
  CQ.initAdminAccount();

  var $loginPanel = $('#loginPanel');
  var $dashboardPanel = $('#dashboardPanel');
  var $loginForm = $('#loginForm');
  var $loginError = $('#loginError');

  /* ==================== 登录状态检查 ==================== */
  if (CQ.isAdminLoggedIn()) {
    showDashboard();
  }

  /* ==================== 登录表单 ==================== */
  $loginForm.on('submit', function (e) {
    e.preventDefault();
    $loginError.text('');

    var username = $('#loginUser').val().trim();
    var password = $('#loginPass').val().trim();

    if (!username || !password) {
      $loginError.text('请输入用户名和密码');
      return;
    }

    if (CQ.verifyAdmin(username, password)) {
      CQ.setAdminLoginStatus(true);
      showDashboard();
    } else {
      $loginError.text('用户名或密码错误，请重试');
    }
  });

  /**
   * 切换到管理面板视图
   */
  function showDashboard() {
    $loginPanel.hide();
    $dashboardPanel.show();
    $('#adminName').text(localStorage.getItem(CQ.STORAGE_KEYS.ADMIN_USER));
    loadNoteList();
    checkStorageStatus();
  }

  /**
   * 切换回登录面板
   */
  function showLogin() {
    $dashboardPanel.hide();
    $loginPanel.show();
    $loginForm[0].reset();
    $loginError.text('');
  }

  /* ==================== 修改密码 ==================== */
  $('#changePasswordForm').on('submit', function (e) {
    e.preventDefault();
    $('#passwordError').text('');
    $('#passwordSuccess').text('');

    var oldPass = $('#oldPass').val().trim();
    var newPass = $('#newPass').val().trim();
    var confirmPass = $('#confirmPass').val().trim();
    var storedPass = localStorage.getItem(CQ.STORAGE_KEYS.ADMIN_PASS);

    if (oldPass !== storedPass) {
      $('#passwordError').text('当前密码不正确');
      return;
    }

    if (newPass.length < 4) {
      $('#passwordError').text('新密码长度至少为 4 位');
      return;
    }

    if (newPass !== confirmPass) {
      $('#passwordError').text('两次输入的新密码不一致');
      return;
    }

    localStorage.setItem(CQ.STORAGE_KEYS.ADMIN_PASS, newPass);
    $('#passwordSuccess').text('密码修改成功！');
    $('#changePasswordForm')[0].reset();

    setTimeout(function () {
      $('#passwordSuccess').text('');
    }, 3000);
  });

  /* ==================== 退出登录 ==================== */
  $('#logoutBtn').on('click', function () {
    if (confirm('确定要退出登录吗？')) {
      CQ.setAdminLoginStatus(false);
      showLogin();
    }
  });

  /* ==================== 留言管理 ==================== */

  /**
   * 加载留言列表到管理面板
   */
  function loadNoteList() {
    var notes = CQ.getNotes();
    var $list = $('#adminNoteList');
    $('#noteCount').text(notes.length);

    if (notes.length === 0) {
      $list.html('<p class="empty-hint">暂无留言</p>');
      return;
    }

    var html = '';
    notes.forEach(function (note) {
      // 获取位置标签
      var locLabel = '';
      if (note.location && CQ.LOCATIONS[note.location]) {
        locLabel = CQ.LOCATIONS[note.location].label;
      } else {
        locLabel = '📝 留言墙';
      }
      html += '' +
        '<div class="admin-note-item" data-id="' + note.id + '">' +
          '<div class="note-info">' +
            '<strong>' + note.title + '</strong>' +
            '<span>' + note.author + ' · ' + locLabel + ' · ' + CQ.formatTime(note.createdAt) + '</span>' +
          '</div>' +
          '<button class="btn-delete" data-id="' + note.id + '">删除</button>' +
        '</div>';
    });
    $list.html(html);

    // 绑定删除按钮事件
    $list.find('.btn-delete').on('click', function () {
      var id = $(this).data('id');
      if (confirm('确定要删除这条留言吗？此操作不可撤销。')) {
        CQ.deleteNote(id);
        loadNoteList();
        checkStorageStatus();
      }
    });
  }

  /* ==================== 存储状态检查 ==================== */
  function checkStorageStatus() {
    var check = CQ.checkStorageLimit();
    $('#storageUsage').text(check.usagePercent + '%');

    var $warning = $('#storageWarning');
    if (check.isNearLimit) {
      $warning.show();
      $('#storageWarningMsg').text(check.warningMsg);
    } else {
      $warning.hide();
    }
  }

  // 定期刷新存储状态
  setInterval(checkStorageStatus, 30000);

  /* ==================== 监听跨标签页数据变化 ==================== */
  $(window).on('storage', function (e) {
    if (e.originalEvent.key === CQ.STORAGE_KEYS.NOTES) {
      loadNoteList();
      checkStorageStatus();
    }
  });

})(jQuery, window.CQ);
