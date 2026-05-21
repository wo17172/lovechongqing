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

  // 位置到容器的映射
  var locationContainers = {
    eat:   '#notes-eat',
    drink: '#notes-drink',
    play:  '#notes-play',
    fun:   '#notes-fun',
    wall:  '#noteWall'
  };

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
    var location = $('#noteLocation').val() || 'wall';

    if (!author || !title) {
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

    var note = CQ.addNote({ author: author, title: title, content: content, location: location });
    if (note) {
      if (storageCheck.isNearLimit) {
        alert(storageCheck.warningMsg + '\n\n请通知管理员清理数据。');
      }
      renderNote(note, true);
      $noteForm[0].reset();
      $charCount.text('0 / 200');
      $('#noteAuthor, #noteTitle').css('border-color', '');

      // 如果发帖位置不是留言墙，自动滚动到对应 Section
      if (location !== 'wall') {
        var targetSection = CQ.LOCATIONS[location] && CQ.LOCATIONS[location].section;
        if (targetSection) {
          var $target = $('#' + targetSection);
          if ($target.length) {
            setTimeout(function () {
              $('html, body').animate({ scrollTop: $target.offset().top }, 600, 'swing');
            }, 300);
          }
        }
      }
    } else {
      alert('留言存储失败，localStorage 可能已满，请联系管理员清理数据。');
    }
  });

  /**
   * 根据便利贴的 location 获取对应的容器
   * @param {object} note
   * @returns {jQuery} 容器 jQuery 对象
   */
  function getNoteContainer(note) {
    var loc = note.location || 'wall';
    var selector = locationContainers[loc] || '#noteWall';
    return $(selector);
  }

  /**
   * 渲染单条便利贴
   * @param {object} note - 便利贴数据对象
   * @param {boolean} prepend - 是否插入到最前面（新留言）
   * @param {boolean} animate - 是否播放入场动画（默认 true）
   */
  function renderNote(note, prepend, animate) {
    if (animate === undefined) { animate = true; }

    var styleAttr = '';
    var $container = getNoteContainer(note);

    if (note.location && note.location !== 'wall') {
      // Section 漂浮便利贴 — 使用绝对定位百分比
      var posX = note.posX != null ? note.posX : 20;
      var posY = note.posY != null ? note.posY : 20;
      styleAttr = 'style="left:' + posX + '%; top:' + posY + '%; ' +
        '--note-rotate:' + note.rotate + 'deg; transform: rotate(' + note.rotate + 'deg);"';
    } else {
      // 留言墙便利贴 — 使用相对布局和 flex
      styleAttr = 'style="--note-rotate:' + note.rotate + 'deg; transform: rotate(' + note.rotate + 'deg);"';
    }

    var $note = $(
      '<div class="sticky-note color-' + note.color + '" data-id="' + note.id + '" ' +
      'data-location="' + (note.location || 'wall') + '" ' + styleAttr + '>' +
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

    // 禁用入场动画
    if (!animate) {
      $note.css('animation', 'none');
    }

    // 删除按钮事件
    $note.find('.note-delete').on('click', function (ev) {
      ev.stopPropagation();
      if (confirm('确定要删除这条留言吗？')) {
        var noteId = $note.data('id');
        CQ.deleteNote(noteId);
        $note.addClass('removing');
        setTimeout(function () {
          $note.remove();
          updateAllEmptyStates();
        }, 300);
      }
    });

    // Section 便利贴绑定拖动事件
    if (note.location && note.location !== 'wall') {
      bindDragEvents($note[0], $container[0], note.id);
    }

    if (prepend) {
      $container.prepend($note);
    } else {
      $container.append($note);
    }

    updateAllEmptyStates();
  }

  /* ==================== 拖动功能 ==================== */

  /**
   * 为便利贴 DOM 元素绑定鼠标/触摸拖动事件
   * @param {HTMLElement} el - 便利贴 DOM 元素
   * @param {HTMLElement} container - 容器 DOM 元素（用于计算百分比）
   * @param {string} noteId - 便利贴 ID
   */
  function bindDragEvents(el, container, noteId) {
    var startX, startY, origLeft, origTop;
    var $el = $(el);
    var isDragging = false;
    var hasMoved = false;

    // 鼠标事件
    $el.on('mousedown', function (e) {
      if ($(e.target).closest('.note-delete').length) { return; } // 点击删除按钮时不拖动
      e.preventDefault();
      startDrag(e.clientX, e.clientY);
    });

    // 触摸事件
    $el.on('touchstart', function (e) {
      if ($(e.target).closest('.note-delete').length) { return; }
      var touch = e.originalEvent.touches[0];
      startDrag(touch.clientX, touch.clientY);
    });

    function startDrag(clientX, clientY) {
      isDragging = true;
      hasMoved = false;
      $el.addClass('dragging');
      startX = clientX;
      startY = clientY;
      origLeft = $el[0].offsetLeft;
      origTop = $el[0].offsetTop;
    }

    // 全局移动和释放事件
    $(document).on('mousemove', function (e) {
      if (!isDragging) { return; }
      e.preventDefault();
      doDrag(e.clientX, e.clientY);
    });

    $(document).on('touchmove', function (e) {
      if (!isDragging) { return; }
      var touch = e.originalEvent.touches[0];
      doDrag(touch.clientX, touch.clientY);
    });

    $(document).on('mouseup touchend', function () {
      if (!isDragging) { return; }
      isDragging = false;
      $el.removeClass('dragging');

      // 拖动结束后保存位置
      if (hasMoved) {
        var containerW = container.clientWidth;
        var containerH = container.clientHeight;
        var leftPct = containerW > 0 ? Math.round($el[0].offsetLeft / containerW * 100) : 0;
        var topPct = containerH > 0 ? Math.round($el[0].offsetTop / containerH * 100) : 0;
        // 限制在 2%~92% 之间，防止拖出可视区
        leftPct = Math.max(2, Math.min(92, leftPct));
        topPct = Math.max(2, Math.min(92, topPct));
        $el.css({ left: leftPct + '%', top: topPct + '%' });
        CQ.updateNotePosition(noteId, leftPct, topPct);
      }
    });

    function doDrag(clientX, clientY) {
      var dx = clientX - startX;
      var dy = clientY - startY;
      if (Math.abs(dx) < 3 && Math.abs(dy) < 3) { return; } // 防止微动手误触发
      hasMoved = true;
      var newLeft = origLeft + dx;
      var newTop = origTop + dy;
      $el.css({ left: newLeft + 'px', top: newTop + 'px' });
    }
  }

  /* ==================== 空状态与加载 ==================== */

  /**
   * 更新所有容器的空状态提示
   */
  function updateAllEmptyStates() {
    // 留言墙空状态
    var $existingWall = $noteWall.find('.empty-notes');
    if ($noteWall.children('.sticky-note').length === 0) {
      if (!$existingWall.length) {
        $noteWall.append('<p class="empty-notes">还没有留言，快来贴上你的山城记忆吧！📌</p>');
      }
    } else {
      $existingWall.remove();
    }

    // 各 Section 空状态（不显示提示，保持透明看不到即可）
    // section-notes 为空时不需要特殊处理，本身就是透明的
  }

  /**
   * 加载所有便利贴到各自的位置容器
   */
  function loadAllNotes() {
    // 清空所有容器
    $.each(locationContainers, function (key, selector) {
      $(selector).empty();
    });

    var notes = CQ.getNotes();
    if (notes.length === 0) {
      $noteWall.append('<p class="empty-notes">还没有留言，快来贴上你的山城记忆吧！📌</p>');
      return;
    }

    notes.forEach(function (note) {
      renderNote(note, false, false);
    });
  }

  /**
   * 切换管理员模式（显示/隐藏删除按钮）
   */
  function toggleAdminMode() {
    isAdminMode = CQ.isAdminLoggedIn();
    if (isAdminMode) {
      $('.sticky-note').addClass('admin-mode');
    } else {
      $('.sticky-note').removeClass('admin-mode');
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
