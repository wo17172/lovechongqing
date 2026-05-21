/**
 * 主页面交互逻辑
 * 功能：导航栏平滑滚动、移动端菜单、便利贴留言CRUD、管理员模式
 */
(function ($, CQ) {
  'use strict';

  /* ==================== 导航栏交互 ==================== */

  // 点击导航链接 — 平滑滚动到对应 Section
  $('#navMenu').on('click', 'a[data-nav]', function (e) {
    e.preventDefault();
    var targetId = $(this).attr('href');
    var $target = $(targetId);
    if ($target.length) {
      var offsetTop = $target.offset().top;
      $('html, body').animate({ scrollTop: offsetTop }, 600, 'swing');
    }
    // 移动端关闭菜单
    $('#navMenu').removeClass('active');
    $('#navToggle').removeClass('active');
  });

  // 移动端菜单切换
  $('#navToggle').on('click', function () {
    $(this).toggleClass('active');
    $('#navMenu').toggleClass('active');
  });

  // 点击菜单外的区域关闭移动端菜单
  $(document).on('click', function (e) {
    if (!$(e.target).closest('#navbar').length) {
      $('#navMenu').removeClass('active');
      $('#navToggle').removeClass('active');
    }
  });

  // 滚动时导航栏添加阴影效果
  var $navbar = $('#navbar');
  $(window).on('scroll', function () {
    if ($(window).scrollTop() > 30) {
      $navbar.addClass('scrolled');
    } else {
      $navbar.removeClass('scrolled');
    }
  });

  /* ==================== 导航栏当前 Section 高亮 ==================== */
  (function () {
    var $navLinks = $('#navMenu').find('a[data-nav]');
    var $sections = [];
    $navLinks.each(function () {
      var id = $(this).attr('href');
      var $sec = $(id);
      if ($sec.length) { $sections.push($sec); }
    });

    $(window).on('scroll', function () {
      var scrollMid = $(window).scrollTop() + $(window).height() / 2;
      var currentId = null;

      $sections.forEach(function ($sec) {
        var top = $sec.offset().top;
        var bottom = top + $sec.outerHeight();
        if (scrollMid >= top && scrollMid < bottom) {
          currentId = '#' + $sec.attr('id');
        }
      });

      $navLinks.each(function () {
        var $link = $(this);
        if ($link.attr('href') === currentId) {
          $link.addClass('active-nav');
        } else {
          $link.removeClass('active-nav');
        }
      });
    });
  })();

  /* ==================== 便利贴留言功能 ==================== */

  var $noteWall = $('#noteWall');
  var $noteForm = $('#noteForm');
  var $charCount = $('#charCount');
  var $noteContent = $('#noteContent');
  var isAdminMode = CQ.isAdminLoggedIn();

  // 字数统计
  $noteContent.on('input', function () {
    var len = $(this).val().length;
    $charCount.text(len + ' / 200');
    if (len > 180) {
      $charCount.css('color', '#ff9800');
    } else {
      $charCount.css('color', '');
    }
  });

  // 提交留言
  $noteForm.on('submit', function (e) {
    e.preventDefault();

    var author = $('#noteAuthor').val().trim();
    var title = $('#noteTitle').val().trim();
    var content = $noteContent.val().trim();

    if (!author || !title) {
      // 简单的必填校验
      if (!author) { $('#noteAuthor').css('border-color', '#ff4444').focus(); }
      if (!title) { $('#noteTitle').css('border-color', '#ff4444'); }
      setTimeout(function () {
        $('#noteAuthor, #noteTitle').css('border-color', '');
      }, 1500);
      return;
    }

    // 检查 localStorage 容量
    var storageCheck = CQ.checkStorageLimit();
    if (storageCheck.isNearLimit) {
      alert(storageCheck.warningMsg + '\n\n请通知管理员清理数据。');
    }

    var note = CQ.addNote({ author: author, title: title, content: content });
    if (note) {
      // 如果存储警告触发，再提醒一次
      if (storageCheck.isNearLimit) {
        alert(storageCheck.warningMsg + '\n\n请通知管理员清理数据。');
      }
      renderNote(note, true);
      $noteForm[0].reset();
      $charCount.text('0 / 200');
      $('#noteAuthor, #noteTitle').css('border-color', '');
    } else {
      alert('留言存储失败，localStorage 可能已满，请联系管理员清理数据。');
    }
  });

  /**
   * 渲染单条便利贴到墙上
   * @param {object} note - 便利贴数据对象
   * @param {boolean} prepend - 是否插入到最前面（新留言）
   */
  function renderNote(note, prepend) {
    var $note = $(
      '<div class="sticky-note color-' + note.color + '" data-id="' + note.id + '" ' +
      'style="--note-rotate:' + note.rotate + 'deg; transform: rotate(' + note.rotate + 'deg);">' +
        '<div class="note-author">' + note.author + '</div>' +
        '<div class="note-title">' + (note.title || '') + '</div>' +
        '<div class="note-content">' + (note.content || '') + '</div>' +
        '<div class="note-time">' + CQ.formatTime(note.createdAt) + '</div>' +
        '<div class="note-delete" title="删除此留言">&times;</div>' +
      '</div>'
    );

    // 管理员模式下显示删除按钮
    if (isAdminMode) {
      $note.addClass('admin-mode');
    }

    // 删除按钮事件
    $note.find('.note-delete').on('click', function (e) {
      e.stopPropagation();
      if (confirm('确定要删除这条留言吗？')) {
        var noteId = $note.data('id');
        CQ.deleteNote(noteId);
        $note.addClass('removing');
        setTimeout(function () {
          $note.remove();
          updateEmptyState();
        }, 300);
      }
    });

    if (prepend) {
      $noteWall.prepend($note);
    } else {
      $noteWall.append($note);
    }

    updateEmptyState();
  }

  /**
   * 更新空状态提示
   */
  function updateEmptyState() {
    var $existing = $noteWall.find('.empty-notes');
    if ($noteWall.children('.sticky-note').length === 0) {
      if (!$existing.length) {
        $noteWall.append('<p class="empty-notes">还没有留言，快来贴上你的山城记忆吧！📌</p>');
      }
    } else {
      $existing.remove();
    }
  }

  /**
   * 加载所有便利贴
   */
  function loadAllNotes() {
    $noteWall.empty();
    var notes = CQ.getNotes();
    if (notes.length === 0) {
      $noteWall.append('<p class="empty-notes">还没有留言，快来贴上你的山城记忆吧！📌</p>');
      return;
    }
    notes.forEach(function (note) {
      renderNote(note, false);
    });
  }

  /**
   * 切换管理员模式（显示/隐藏删除按钮）
   */
  function toggleAdminMode() {
    isAdminMode = CQ.isAdminLoggedIn();
    if (isAdminMode) {
      $noteWall.find('.sticky-note').addClass('admin-mode');
    } else {
      $noteWall.find('.sticky-note').removeClass('admin-mode');
    }
  }

  // 监听 localStorage 变化（用于跨标签页同步管理员登录状态）
  $(window).on('storage', function (e) {
    if (e.originalEvent.key === CQ.STORAGE_KEYS.ADMIN_LOGIN) {
      toggleAdminMode();
    }
    // 如果在其他标签页修改了留言数据
    if (e.originalEvent.key === CQ.STORAGE_KEYS.NOTES) {
      loadAllNotes();
    }
  });

  /* ==================== 存储空间定时检查 ==================== */
  setInterval(function () {
    // 仅在管理员模式下才弹窗提醒
    if (!CQ.isAdminLoggedIn()) { return; }
    var check = CQ.checkStorageLimit();
    if (check.isNearLimit && check.usagePercent >= 90) {
      // 避免频繁弹窗，检查 sessionStorage 标记
      if (!sessionStorage.getItem('cq_warned_storage')) {
        sessionStorage.setItem('cq_warned_storage', '1');
        alert('⚠️【管理员提醒】\n\nlocalStorage 使用已超过 ' + check.usagePercent +
          '%，即将达到上限。\n请前往管理后台清理旧留言数据。');
      }
    }
    // 使用率降到 80% 以下时重置警告标记
    if (check.usagePercent < 80) {
      sessionStorage.removeItem('cq_warned_storage');
    }
  }, 30000); // 每 30 秒检查一次

  /* ==================== 页面初始化 ==================== */
  CQ.initAdminAccount();
  loadAllNotes();
  toggleAdminMode();

})(jQuery, window.CQ);
