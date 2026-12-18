/* ChatDesk interactive prototype — dependency-free local app.
 * All contacts, messages, call records and business data are fictional demo content.
 */
(() => {
  'use strict';

  const STORAGE_KEY = 'chatdesk.prototype.v1';
  const SCHEMA = 3;
  const TABS = ['chats', 'calls', 'updates', 'tools'];
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  const icon = (name, cls = '') => `<svg class="ico ${cls}" aria-hidden="true"><use href="#i-${name}"></use></svg>`;
  const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (ch) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[ch]));
  const uid = (prefix = 'id') => `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  const nowTime = () => {
    const d = new Date();
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  };
  const pad2 = (n) => String(n).padStart(2, '0');
  const formatDate = (value) => {
    if (!value) return '—';
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return String(value);
    return `${d.getFullYear()}/${pad2(d.getMonth() + 1)}/${pad2(d.getDate())}`;
  };
  const formatBytes = (bytes) => {
    const n = Number(bytes) || 0;
    if (n < 1024) return `${n} B`;
    if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
    return `${(n / 1024 / 1024).toFixed(2)} MB`;
  };
  const formatDuration = (sec) => `${pad2(Math.floor(sec / 60))}:${pad2(sec % 60)}`;
  const relativeChecked = (ts) => {
    if (!ts) return '尚未检查';
    const delta = Math.max(0, Date.now() - ts);
    if (delta < 30000) return '刚刚检查';
    if (delta < 3600000) return `${Math.floor(delta / 60000)} 分钟前检查`;
    return `${formatDate(ts)} 检查`;
  };
  const deepMerge = (base, extra) => {
    const out = Array.isArray(base) ? base.slice() : { ...base };
    if (!extra || typeof extra !== 'object') return out;
    for (const key of Object.keys(extra)) {
      if (extra[key] && typeof extra[key] === 'object' && !Array.isArray(extra[key])
          && base && typeof base[key] === 'object' && !Array.isArray(base[key])) {
        out[key] = deepMerge(base[key], extra[key]);
      } else {
        out[key] = extra[key];
      }
    }
    return out;
  };

  function makeSeedState() {
    return {
      chats: [
        { id: 'community-general', kind: 'community', name: 'Ctomall', subtitle: 'General', avatar: 'pink', icon: 'users', preview: '广告已经重新投放。', time: '', unread: 0, inContacts: true, muted: false, blocked: false, locked: false },
        { id: 'kitchen', kind: 'business', name: 'Spice Lane Kitchen', avatar: 'biz', phone: '+1 (555) 010-0300', preview: '疑似冒充官方的账号验证消息', time: '09:06', unread: 1, risk: true, inContacts: false, muted: false, blocked: false, locked: false, reported: false },
        { id: 'nora', kind: 'contact', name: 'Nora Lin', avatar: 'coral', initials: 'NL', phone: '+86 138 0000 4821', preview: '好，到时见。', time: '昨天', unread: 0, online: true, inContacts: true, muted: false, blocked: false, locked: false },
        { id: 'megha', kind: 'business', name: 'Luma 客服中心', avatar: 'biz', phone: '+1 (555) 010-0201', preview: '您的订单 #CD-2048 已发货。', time: '12/16', unread: 0, inContacts: false, muted: false, blocked: false, locked: false },
        { id: 'ctomall-team', kind: 'group', name: 'Ctomall 团队', avatar: 'pink', icon: 'users', preview: 'Mia：新版素材已经上传到目录。', time: '12/16', unread: 3, inContacts: true, muted: false, blocked: false, locked: false },
        { id: 'self', kind: 'self', name: '+86 138 0000 8882（你）', avatar: 'ink', initials: 'C', phone: '+86 138 0000 8882', preview: '好的，感谢支持！', time: '12/15', unread: 0, inContacts: true, muted: false, blocked: false, locked: false },
        { id: 'parinay', kind: 'business', name: 'Palm Grove 度假酒店', avatar: 'biz', phone: '+1 (555) 010-0202', preview: '您预订的园景房已确认。', time: '12/15', unread: 0, inContacts: false, muted: false, blocked: false, locked: false },
        { id: 'decor', kind: 'business', name: 'Bloom 家居', avatar: 'biz', phone: '+1 (555) 010-0203', preview: '感谢咨询，最新目录已更新。', time: '12/14', unread: 0, inContacts: false, muted: false, blocked: false, locked: false }
      ],
      messages: {
        'community-general': [
          { id: 'm-cg-1', from: 'them', sender: 'Admin', text: '[公告] 欢迎来到 Ctomall 社群 · General。这里会同步本周活动与运营提醒。', time: '23:36' },
          { id: 'm-cg-2', from: 'them', sender: 'Admin', text: '广告已经重新投放，本周素材已更新。', time: '23:38' }
        ],
        'kitchen': [
          {
            id: 'm-kitchen-1', from: 'them', type: 'text', time: '09:06', riskAction: '开始验证',
            text: '尊敬的用户 8613800008882 您好\n系统检测到您的账号近期存在异常行为（多地区 IP 频率切换登录），并涉及泄露隐私数据，目前已被标记为【高风险账号】。\n\n为保障您的账号安全，请务必在【24 小时内】完成身份验证，否则系统将：\n• 限制消息发送与接收\n• 禁止加入及邀请群组\n• 暂停语音及通话功能\n• 严重情况将封锁账号\n\n请按下方【开始验证】进行验证，以恢复账号正常使用。'
          }
        ],
        'nora': [
          { id: 'm-nora-1', from: 'them', text: '周末的行程定了吗？', time: '昨天 18:42' },
          { id: 'm-nora-2', from: 'me', text: '定了，周六下午两点见 😊', time: '昨天 18:44', status: 'read' },
          { id: 'm-nora-3', from: 'them', text: '好，到时见。', time: '昨天 18:45' }
        ],
        'megha': [
          { id: 'm-megha-1', from: 'them', text: '您好！您的订单 #CD-2048 已发货。', time: '12/16 10:08' },
          { id: 'm-megha-2', from: 'me', text: '谢谢，物流单号可以发我一下吗？', time: '12/16 10:12', status: 'read' },
          { id: 'm-megha-3', from: 'them', text: '已通过目录卡片发送，请查收。', time: '12/16 10:13' }
        ],
        'ctomall-team': [
          { id: 'm-team-1', from: 'them', sender: 'Mia', text: '新版素材已经上传到目录。', time: '12/16 09:40' },
          { id: 'm-team-2', from: 'them', sender: 'Leo', text: '下午三点前确认一下预览链接。', time: '12/16 09:43' },
          { id: 'm-team-3', from: 'them', sender: 'Mia', text: '收到请回复 👀', time: '12/16 09:45' }
        ],
        'self': [
          { id: 'm-self-1', from: 'me', text: '好的，感谢支持！', time: '12/15 17:20', status: 'read' }
        ],
        'parinay': [
          { id: 'm-parinay-1', from: 'them', text: '您好，您预订的园景房已确认。', time: '12/15 11:26' },
          { id: 'm-parinay-2', from: 'them', text: '入住当天请向前台出示此确认消息。', time: '12/15 11:27' }
        ],
        'decor': [
          { id: 'm-decor-1', from: 'them', text: '感谢咨询，最新目录已更新。', time: '12/14 15:10' }
        ]
      },
      calls: [
        { id: 'c1', chatId: 'nora', dir: 'missed', time: '今天 09:42' },
        { id: 'c2', chatId: 'kitchen', dir: 'incoming', time: '昨天 14:17' },
        { id: 'c3', chatId: 'megha', dir: 'incoming', time: '12月16日 10:05' },
        { id: 'c4', chatId: 'parinay', dir: 'missed', time: '12月15日 18:33' },
        { id: 'c5', chatId: 'decor', dir: 'outgoing', time: '12月15日 10:09' }
      ],
      statuses: [
        { id: 's-nora', name: 'Nora Lin', avatar: 'coral', initials: 'NL', time: '2 分钟前', bg: 'sunset', glyph: 'NL', caption: '周末的灵感板已更新', seen: false },
        { id: 's-team', name: 'Ctomall 团队', avatar: 'pink', icon: 'users', time: '今天 09:12', bg: 'forest', glyph: 'NEW', caption: '冬日香氛系列上新', seen: false },
        { id: 's-megha', name: 'Luma', avatar: 'gold', initials: 'L', time: '昨天', bg: 'ocean', glyph: '03', caption: '订单打包中，今天发出', seen: true },
        { id: 's-decor', name: 'Bloom 家居', avatar: 'violet', initials: 'B', time: '昨天', bg: 'lilac', glyph: '✦', caption: '空间布置的三个小灵感', seen: true }
      ],
      settings: {
        theme: 'light',
        privacy: { receipts: true, presence: true },
        notifications: { messages: true, previews: true, groups: true },
        storage: { autoDownload: true },
        greeting: { enabled: true, text: '您好！感谢联系 Ctomall，请问有什么可以帮您？' },
        away: { enabled: false, text: '我们现在不在线，会在下一个工作日尽快回复您。' },
        quickReplies: ['好的，收到！', '感谢您的咨询，我们马上为您处理。', '方便留下您的订单号吗？', '您的订单已发出，请留意物流信息。'],
        favorites: ['nora'],
        contactSync: true
      }
    };
  }

  function loadState() {
    let saved = null;
    try { saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null'); } catch (e) { saved = null; }
    if (!saved || saved.schema !== SCHEMA || !Array.isArray(saved.chats)) return makeSeedState();
    const seed = makeSeedState();
    return {
      chats: saved.chats,
      messages: { ...seed.messages, ...(saved.messages || {}) },
      calls: Array.isArray(saved.calls) ? saved.calls : seed.calls,
      statuses: Array.isArray(saved.statuses) ? saved.statuses : seed.statuses,
      settings: deepMerge(seed.settings, saved.settings || {})
    };
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        schema: SCHEMA, chats: state.chats, messages: state.messages,
        calls: state.calls, statuses: state.statuses, settings: state.settings
      }));
    } catch (e) { /* storage is optional for this local prototype */ }
  }

  const runtime = {
    viewStack: [{ name: 'chats', params: {} }],
    overlay: null,
    update: null,
    everChecked: false,
    toastTimer: null,
    call: null,
    story: null,
    callTimers: { connect: null, tick: null },
    storyTimer: null,
    chatSearch: '',
    dialerInput: '',
    callSearchQuery: '',
    statusDraftBg: 'mint',
    lastUpdateState: null,
    lastUpdateCode: 0
  };

  let state = loadState();

  const APP_DEFAULTS = {
    versionName: '1.0.0', versionCode: 1000000,
    otaOwner: 'ctomall', otaRepo: 'chatdesk-prototype',
    packageName: 'com.ctomall.chatdesk.prototype',
    platform: 'web-preview', device: '浏览器预览', sdkInt: 0
  };
  let APP_INFO = { ...APP_DEFAULTS };
  const realNative = window.ChatDeskNative || null;

  function createMockNative() {
    let snap = {
      type: 'update', state: 'idle', message: '',
      currentVersionName: APP_INFO.versionName, currentVersionCode: APP_INFO.versionCode,
      checkedAt: 0, progressBytes: 0, progressTotal: 0, latest: null, canInstall: false
    };
    let progressTimer = null;
    let stageTimer = null;
    const mockLatest = () => ({
      tagName: 'v1.0.2', versionName: '1.0.2', versionCode: 1000002,
      notes: '• 更新中心状态更清晰\n• 优化安装权限引导\n• 修复若干体验问题\n\n这是浏览器预览使用的模拟更新数据。',
      apkUrl: 'https://github.com/ctomall/chatdesk-prototype/releases/download/v1.0.2/chatdesk-prototype-v1.0.2.apk',
      apkFileName: 'chatdesk-prototype-v1.0.2.apk',
      sha256: '0000000000000000000000000000000000000000000000000000000000000000',
      sizeBytes: 1680000, htmlUrl: 'https://github.com/ctomall/chatdesk-prototype/releases/tag/v1.0.2',
      publishedAt: '2026-12-18T02:00:00Z'
    });
    const emit = () => {
      if (typeof window.__nativeEvent === 'function') {
        try { window.__nativeEvent(JSON.stringify(snap)); } catch (e) { /* noop */ }
      }
    };
    const clearTimers = () => {
      if (progressTimer) { clearInterval(progressTimer); progressTimer = null; }
      if (stageTimer) { clearTimeout(stageTimer); stageTimer = null; }
    };
    return {
      getDeviceInfo: () => JSON.stringify({ ...APP_INFO, platform: 'browser-preview', device: 'Chrome 预览' }),
      getUpdateState: () => JSON.stringify(snap),
      checkForUpdate() {
        clearTimers();
        snap = { ...snap, state: 'checking', message: '正在连接 GitHub Releases…', latest: null };
        emit();
        stageTimer = setTimeout(() => {
          const remote = mockLatest();
          snap.checkedAt = Date.now();
          if (remote.versionCode > snap.currentVersionCode) {
            snap = { ...snap, state: 'available', latest: remote, message: `发现新版本 v${remote.versionName}` };
          } else {
            snap = { ...snap, state: 'up_to_date', latest: null, message: '当前已是最新版本' };
          }
          emit();
        }, 850);
      },
      downloadUpdate() {
        if (!snap.latest) return;
        clearTimers();
        const total = snap.latest.sizeBytes;
        let bytes = 0;
        snap = { ...snap, state: 'downloading', progressBytes: 0, progressTotal: total, message: '正在从 GitHub 下载安装包…' };
        emit();
        progressTimer = setInterval(() => {
          bytes = Math.min(total, bytes + total * 0.12);
          snap = { ...snap, progressBytes: Math.round(bytes) };
          emit();
          if (bytes >= total) {
            clearInterval(progressTimer); progressTimer = null;
            snap = { ...snap, state: 'verifying', message: '下载完成，正在校验安装包…' };
            emit();
            stageTimer = setTimeout(() => {
              snap = { ...snap, state: 'ready', message: '模拟校验通过；浏览器预览无法调起 Android 安装器' };
              emit();
            }, 700);
          }
        }, 220);
      },
      cancelDownload() {
        if (snap.state !== 'downloading') return;
        clearTimers();
        snap = { ...snap, state: 'available', progressBytes: 0, message: '下载已取消' };
        emit();
      },
      installUpdate() {
        if (snap.state === 'ready' || snap.state === 'needs_permission') {
          showToast('浏览器预览不调起系统安装器；请在 Android APK 中体验');
        } else {
          showToast('请先完成更新下载');
        }
      },
      openReleasesPage() { showToast('浏览器预览不打开外部页面；APK 中会打开 GitHub Releases'); },
      openLatestReleasePage() { showToast('浏览器预览不打开外部页面；APK 中会打开对应 Release'); },
      openRepositoryPage() { showToast('浏览器预览不打开外部页面；APK 中会打开 GitHub 仓库'); },
      setSystemTheme() {},
      toast(text) { showToast(text); }
    };
  }

  const nativeBridge = realNative || createMockNative();
  try {
    if (realNative) APP_INFO = { ...APP_INFO, ...JSON.parse(realNative.getDeviceInfo()) };
  } catch (e) { /* keep defaults */ }

  function normalizeUpdate(s) {
    const base = {
      type: 'update', state: 'idle', message: '',
      currentVersionName: APP_INFO.versionName, currentVersionCode: APP_INFO.versionCode,
      checkedAt: 0, progressBytes: 0, progressTotal: 0, latest: null, canInstall: false
    };
    const out = { ...base, ...(s && typeof s === 'object' ? s : {}) };
    out.checkedAt = Number(out.checkedAt) || 0;
    out.progressBytes = Number(out.progressBytes) || 0;
    out.progressTotal = Number(out.progressTotal) || 0;
    out.currentVersionCode = Number(out.currentVersionCode) || APP_INFO.versionCode;
    out.latest = out.latest && typeof out.latest === 'object' ? out.latest : null;
    return out;
  }

  try { runtime.update = normalizeUpdate(JSON.parse(nativeBridge.getUpdateState())); }
  catch (e) { runtime.update = normalizeUpdate(null); }
  if (runtime.update.currentVersionName) APP_INFO.versionName = runtime.update.currentVersionName;
  if (runtime.update.currentVersionCode) APP_INFO.versionCode = runtime.update.currentVersionCode;

  // ---------------------------------------------------------------------------------------------
  // Shared rendering helpers
  // ---------------------------------------------------------------------------------------------

  function initialOf(name) {
    const n = String(name || '').trim();
    if (!n) return '?';
    const words = n.split(/\s+/).filter(Boolean);
    if (words.length >= 2) return (words[0][0] + words[1][0]).toUpperCase();
    if (/^[A-Za-z0-9]/.test(n)) return n.slice(0, 2).toUpperCase();
    return n.slice(0, 2);
  }

  function avatarHTML(item, size = '', extra = '') {
    const color = item.avatar || 'sage';
    const iconName = item.icon || (color === 'biz' ? 'chat' : null) || (item.kind === 'group' || item.kind === 'community' ? 'users' : null);
    const content = iconName ? icon(iconName) : esc(item.initials || initialOf(item.name));
    const dot = item.online === true ? '<i class="online-dot"></i>' : '';
    return `<span class="avatar ${esc(color)} ${size} ${extra}" aria-hidden="true">${content}${dot}</span>`;
  }

  function avatarStackHTML() {
    return `<span class="avatar-stack" aria-hidden="true">
      ${avatarHTML({ avatar: 'coral', initials: 'NL' })}
      ${avatarHTML({ avatar: 'sage', icon: 'chat' })}
      ${avatarHTML({ avatar: 'pink', icon: 'users' })}
    </span>`;
  }

  function chatById(id) { return state.chats.find((c) => c.id === id) || null; }
  function lastMessage(chatId) {
    const list = state.messages[chatId] || [];
    return list.length ? list[list.length - 1] : null;
  }
  function previewOf(message) {
    if (!message) return '';
    if (message.type === 'image') return '图片';
    if (message.type === 'location') return '位置：' + (message.title || '共享位置');
    return String(message.text || '');
  }
  function unreadTotal() {
    return state.chats.reduce((sum, chat) => sum + (Number(chat.unread) || 0), 0);
  }
  function updateAvailable(snap) {
    return !!(snap && snap.latest && Number(snap.latest.versionCode) > Number(snap.currentVersionCode));
  }
  function latestVersion(snap) {
    return snap && snap.latest ? String(snap.latest.versionName || '') : '';
  }

  function showToast(message) {
    const el = $('#toast');
    if (!el) return;
    el.textContent = message;
    el.classList.add('show');
    if (runtime.toastTimer) clearTimeout(runtime.toastTimer);
    runtime.toastTimer = setTimeout(() => {
      el.classList.remove('show');
      runtime.toastTimer = null;
    }, 2400);
  }

  function emptyState(iconName, title, desc) {
    return `<div class="empty-state"><div class="empty-icon">${icon(iconName)}</div><div class="empty-title">${esc(title)}</div><div class="empty-desc">${esc(desc)}</div></div>`;
  }

  function currentEntry() {
    return runtime.viewStack[runtime.viewStack.length - 1];
  }
  function isRootEntry() {
    return TABS.includes(currentEntry().name);
  }
  function setNestedSetting(path, value) {
    const parts = path.split('.');
    let target = state.settings;
    for (let i = 0; i < parts.length - 1; i++) {
      if (!target[parts[i]] || typeof target[parts[i]] !== 'object') target[parts[i]] = {};
      target = target[parts[i]];
    }
    target[parts[parts.length - 1]] = value;
  }
  function getNestedSetting(path) {
    return path.split('.').reduce((target, key) => (target ? target[key] : undefined), state.settings);
  }
  function effectiveTheme() {
    if (state.settings.theme === 'system') {
      return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    }
    return state.settings.theme === 'dark' ? 'dark' : 'light';
  }
  function applyTheme(notifyNative = true) {
    const effective = effectiveTheme();
    document.documentElement.dataset.theme = effective;
    const meta = $('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', effective === 'dark' ? '#101210' : '#f8f8f3');
    if (notifyNative) {
      try { nativeBridge.setSystemTheme(effective); } catch (e) { /* noop */ }
    }
  }

  function renderTabBar() {
    const tabbar = $('#tabbar');
    if (!tabbar) return;
    if (!isRootEntry()) {
      tabbar.hidden = true;
      tabbar.innerHTML = '';
      return;
    }
    const active = currentEntry().name;
    const unread = unreadTotal();
    const hasUpdate = updateAvailable(runtime.update);
    const tabs = [
      { id: 'chats', label: '聊天', icon: 'chat', badge: unread > 0 ? (unread > 99 ? '99+' : String(unread)) : '' },
      { id: 'calls', label: '通话', icon: 'call', badge: '' },
      { id: 'updates', label: '更新', icon: 'status', badge: '' },
      { id: 'tools', label: '工具', icon: 'tools', badge: '', dot: hasUpdate && active !== 'tools' }
    ];
    tabbar.hidden = false;
    tabbar.innerHTML = tabs.map((t) => `
      <button type="button" class="tab-item ${t.id === active ? 'active' : ''}" data-action="switch-tab" data-tab="${t.id}" aria-label="${esc(t.label)}${t.id === 'tools' && hasUpdate ? '，有可用更新' : ''}" ${t.id === active ? 'aria-current="page"' : ''}>
        <span class="nav-pill">${icon(t.icon)}</span>
        <span>${esc(t.label)}</span>
        ${t.badge ? `<span class="nav-badge">${esc(t.badge)}</span>` : ''}
        ${t.dot ? '<span class="nav-dot" aria-hidden="true"></span>' : ''}
      </button>`).join('');
  }

  // ---------------------------------------------------------------------------------------------
  // Chats root
  // ---------------------------------------------------------------------------------------------

  function chatRowHTML(chat) {
    if (chat.kind === 'community') {
      return `<button type="button" class="list-row chat-row community-row" data-action="open-chat" data-id="${esc(chat.id)}">
        ${avatarStackHTML()}
        <span class="row-main">
          <span class="row-top"><span class="row-title">${esc(chat.name)}</span></span>
          <span class="row-sub"><span class="community-sub"><b>${esc(chat.subtitle || 'General')}</b>${icon('chevron', 'xs')}</span><span class="row-snippet">${esc(chat.preview || '')}</span></span>
        </span>
        <span class="row-side">${icon('chevron')}</span>
      </button>`;
    }
    const last = lastMessage(chat.id);
    let snippet = chat.preview || previewOf(last);
    const ownLast = last && last.from === 'me';
    const tick = ownLast
      ? `<span class="snippet-tick ${last.status === 'read' ? 'read' : ''}">${icon(last.status === 'sent' ? 'check' : 'doublecheck', 'xs')}</span>`
      : '';
    const pre = chat.muted ? icon('bell-off', 'xs') : '';
    const unread = Number(chat.unread) || 0;
    return `<button type="button" class="list-row chat-row" data-action="open-chat" data-id="${esc(chat.id)}">
      ${avatarHTML(chat)}
      <span class="row-main">
        <span class="row-top">
          <span class="row-title">${esc(chat.name)}</span>
          ${chat.risk ? '<span class="risk-tag">风险</span>' : ''}
        </span>
        <span class="row-sub">${pre}${tick}<span class="row-snippet ${chat.risk ? 'risk-snippet' : ''}">${esc(snippet)}</span></span>
      </span>
      <span class="row-side">
        <span class="row-meta">${esc(chat.time || '')}</span>
        ${unread > 0 ? `<span class="unread-badge" aria-label="${unread} 条未读">${unread > 99 ? '99+' : unread}</span>` : ''}
      </span>
    </button>`;
  }

  function chatListContentHTML() {
    const query = runtime.chatSearch.trim().toLowerCase();
    const archive = `<button type="button" class="list-row archive-row" data-action="open-archive">
      <span class="archive-icon">${icon('archive')}</span><span class="row-main"><span class="row-title">已归档</span></span>
    </button>`;
    if (query) {
      const matched = state.chats.filter((chat) => {
        const haystack = [chat.name, chat.subtitle, chat.phone, chat.preview, ...(state.messages[chat.id] || []).map((m) => m.text || '')]
          .join(' ').toLowerCase();
        return haystack.includes(query);
      });
      if (!matched.length) {
        return emptyState('search', '没有找到相关会话', '试试联系人姓名、号码或消息中的关键词。');
      }
      return matched.map(chatRowHTML).join('');
    }
    return `${archive}${state.chats.map(chatRowHTML).join('')}
      <div class="list-footer-note">本地交互原型 · 所有联系人、消息与业务数据均为虚构示例</div>`;
  }

  function chatsView() {
    return `<section class="screen screen-enter">
      <header class="page-head">
        <h1 class="page-title">ChatDesk</h1>
        <div class="head-actions">
          <button type="button" class="icon-btn" data-action="toast" data-message="相机入口为原型占位" aria-label="相机">${icon('camera')}</button>
          <button type="button" class="icon-btn" data-action="open-menu" data-menu="chat-list" aria-label="更多选项">${icon('more')}</button>
        </div>
      </header>
      <label class="search-field">
        ${icon('search')}
        <input id="chatSearch" type="search" placeholder="搜索…" autocomplete="off" aria-label="搜索会话" value="${esc(runtime.chatSearch)}">
      </label>
      <div class="scroll"><div id="chatListContent" class="chat-list-content">${chatListContentHTML()}</div></div>
      <button type="button" class="fab" data-action="new-chat" aria-label="新建会话">${icon('plus')}</button>
    </section>`;
  }

  // ---------------------------------------------------------------------------------------------
  // Calls root
  // ---------------------------------------------------------------------------------------------

  function callTargetFromRow(el) {
    const chat = chatById(el.dataset.id);
    if (chat) return chat;
    return {
      id: '', name: el.dataset.name || '未知号码', phone: el.dataset.phone || '',
      avatar: 'blue', icon: 'person', kind: 'unknown'
    };
  }

  function callAvatar(call) {
    const chat = chatById(call.chatId);
    if (chat) return avatarHTML(chat);
    return avatarHTML({ avatar: 'blue', icon: 'person' });
  }

  function callRowHTML(call) {
    const chat = chatById(call.chatId);
    const title = chat ? chat.name : (call.title || call.phone || '未知号码');
    const sub = chat ? (chat.kind === 'group' ? '群组通话' : (chat.phone || '')) : (call.phone || '未知号码');
    const dirIcon = call.dir === 'missed' ? 'call-miss' : call.dir === 'incoming' ? 'call-in' : 'call-out';
    const dirLabel = call.dir === 'missed' ? '未接' : call.dir === 'incoming' ? '来电' : '去电';
    return `<div class="call-row ${call.dir === 'missed' ? 'missed' : ''}">
      <button type="button" class="row-hit" data-action="open-contact" data-id="${esc(call.chatId || '')}" data-title="${esc(title)}" aria-label="查看 ${esc(title)} 的资料">
        ${callAvatar(call)}
        <span class="call-main">
          <span class="call-title">${esc(title)}</span>
          <span class="call-sub">${sub ? esc(sub) : '&nbsp;'}</span>
          <span class="call-time">${icon(dirIcon, 'xs')}<span>${esc(call.time || '')}</span></span>
        </span>
      </button>
      <button type="button" class="icon-btn call-action" data-action="start-call" data-id="${esc(call.chatId || '')}" data-name="${esc(title)}" data-phone="${esc(sub || '')}" aria-label="呼叫 ${esc(title)}">${icon('call')}</button>
    </div>`;
  }

  function callsView() {
    return `<section class="screen screen-enter">
      <header class="page-head">
        <h1 class="page-title regular">通话</h1>
        <div class="head-actions">
          <button type="button" class="icon-btn" data-action="open-call-search" aria-label="搜索通话">${icon('search')}</button>
          <button type="button" class="icon-btn" data-action="open-menu" data-menu="calls" aria-label="通话选项">${icon('more')}</button>
        </div>
      </header>
      <div class="quick-grid">
        <button type="button" class="quick-action" data-action="call-quick" data-kind="call"><span class="quick-circle">${icon('call')}</span><span>通话</span></button>
        <button type="button" class="quick-action" data-action="call-quick" data-kind="schedule"><span class="quick-circle">${icon('calendar')}</span><span>定时</span></button>
        <button type="button" class="quick-action" data-action="call-quick" data-kind="dialpad"><span class="quick-circle">${icon('keypad')}</span><span>数字键盘</span></button>
        <button type="button" class="quick-action" data-action="call-quick" data-kind="favorite"><span class="quick-circle">${icon('heart')}</span><span>特别关注</span></button>
      </div>
      <div class="scroll">
        <h2 class="section-heading">最近通话</h2>
        <div class="call-list">${state.calls.map(callRowHTML).join('')}</div>
      </div>
      <button type="button" class="fab" data-action="new-call" aria-label="发起新通话">${icon('call')}</button>
    </section>`;
  }

  // ---------------------------------------------------------------------------------------------
  // Updates root + story viewer
  // ---------------------------------------------------------------------------------------------

  function statusCardHTML(status, index) {
    return `<button type="button" class="status-card ${status.seen ? 'is-seen' : ''}" data-action="open-story" data-index="${index}" aria-label="查看 ${esc(status.name)} 的近况：${esc(status.caption)}">
      <span class="status-card-bg story-bg-${esc(status.bg || 'mint')}"><span class="story-deco a"></span><span class="story-deco b"></span><span class="story-deco c"></span></span>
      <span class="status-card-shade"></span>
      <span class="status-top">${avatarHTML(status)}<span class="status-time">${esc(status.time || '')}</span></span>
      ${!status.seen ? '<span class="status-seen-dot"></span>' : ''}
      <span class="status-glyph">${esc(status.glyph || '✦')}</span>
      <span class="status-caption">${esc(status.caption || '')}</span>
    </button>`;
  }

  function updatesView() {
    return `<section class="screen screen-enter">
      <header class="page-head">
        <h1 class="page-title regular">更新</h1>
        <div class="head-actions">
          <button type="button" class="icon-btn" data-action="compose-status" aria-label="发布近况">${icon('camera')}</button>
        </div>
      </header>
      <div class="scroll updates-scroll">
        <button type="button" class="my-status" data-action="compose-status">
          <span class="status-ring"><span class="avatar own">C</span><span class="add-dot">${icon('plus')}</span></span>
          <span class="row-main"><span class="my-status-title">我的近况</span><span class="my-status-sub">分享此刻的想法 · 仅保存在本机</span></span>
        </button>
        <h2 class="section-heading tight">最近更新</h2>
        <p class="section-caption">点击卡片查看近况；全部内容均为本地演示。</p>
        ${state.statuses.length ? `<div class="status-strip">${state.statuses.map(statusCardHTML).join('')}</div>` : emptyState('status', '还没有近况', '点击“我的近况”发布第一条文字近况。')}
        <div class="status-empty-tip">近况不会上传到服务器，也不会请求相机或相册权限。原型用渐变色卡片模拟照片内容。</div>
      </div>
    </section>`;
  }

  // ---------------------------------------------------------------------------------------------
  // Tools root
  // ---------------------------------------------------------------------------------------------

  function settingsRowHTML(item, options = {}) {
    const isUpdate = item.key === 'update';
    const avail = updateAvailable(runtime.update);
    const sub = isUpdate
      ? (avail ? `发现新版本 v${latestVersion(runtime.update)}` : `当前 v${APP_INFO.versionName} · 从 GitHub Releases 检查`)
      : item.sub;
    const action = options.action || 'open-setting';
    const attr = options.action === 'open-feature' ? `data-key="${esc(item.key)}"` : `data-key="${esc(item.key)}"`;
    return `<button type="button" class="settings-row" data-action="${action}" ${attr}>
      <span class="settings-icon">${icon(item.icon)}</span>
      <span class="row-main"><span class="row-title">${esc(item.title)}</span><span class="row-sub">${esc(sub || '')}</span></span>
      <span class="chev">${icon('chevron')}</span>
    </button>`;
  }

  function toolsView() {
    const avail = updateAvailable(runtime.update);
    return `<section class="screen screen-enter">
      <header class="page-head">
        <h1 class="page-title regular">工具</h1>
        <div class="head-actions">
          <button type="button" class="icon-btn" data-action="open-menu" data-menu="tools" aria-label="工具选项">${icon('more')}</button>
        </div>
      </header>
      <div class="scroll tools-list">
        <div class="eyebrow row" style="justify-content:flex-start">过去 7 天的效果
          <button type="button" class="icon-btn tiny" data-action="metric-info" aria-label="效果数据说明" style="width:28px;height:28px;margin-left:-4px">${icon('info', 'sm')}</button>
        </div>
        <div class="metrics">
          <button type="button" class="metric-card" data-action="metric-info">
            <span class="metric-ico">${icon('chat')}</span><span class="metric-num">1</span><span class="metric-label">对话发起次数</span>
          </button>
          <button type="button" class="metric-card" data-action="metric-info">
            <span class="metric-ico">${icon('catalog')}</span><span class="metric-num">— —</span><span class="metric-label">目录浏览量</span>
          </button>
          <button type="button" class="metric-card" data-action="metric-info">
            <span class="metric-ico">${icon('status')}</span><span class="metric-num">— —</span><span class="metric-label">动态查看次数</span>
          </button>
        </div>
        ${avail ? `<button type="button" class="update-banner" data-action="open-update">
          <span class="update-banner-icon">${icon('download')}</span>
          <span class="grow"><span class="row-title">发现新版本 v${esc(latestVersion(runtime.update))}</span><span class="row-sub">点击查看更新说明并一键升级</span></span>
          <span class="chev">${icon('chevron', 'xs')}</span>
        </button>` : ''}
        <h2 class="section-heading">拓展你的业务</h2>
        <div class="settings-group">
          ${settingsRowHTML({ key: 'catalog', icon: 'catalog', title: '目录', sub: '显示产品与服务' }, { action: 'open-feature' })}
          ${settingsRowHTML({ key: 'promo', icon: 'megaphone', title: '推广', sub: '通过推广内容吸引新顾客，并引导至 ChatDesk' }, { action: 'open-feature' })}
        </div>
        <h2 class="section-heading">整理你的聊天</h2>
        <div class="settings-group">
          ${settingsRowHTML({ key: 'quickReplies', icon: 'bolt', title: '快速回复', sub: '重复使用常用消息' }, { action: 'open-feature' })}
          ${settingsRowHTML({ key: 'greeting', icon: 'chat', title: '问候消息', sub: '自动欢迎新顾客' }, { action: 'open-feature' })}
          ${settingsRowHTML({ key: 'away', icon: 'clock', title: '离开消息', sub: '在你离开时自动回复' }, { action: 'open-feature' })}
          ${settingsRowHTML({ key: 'lists', icon: 'list', title: '列表', sub: '管理用户和群组' })}
        </div>
        <h2 class="section-heading">管理你的账户</h2>
        <button type="button" class="tools-account-link" data-action="open-settings">
          <span class="info-icon" style="width:34px;height:34px;border-radius:11px">${icon('person', 'sm')}</span>
          账户与设置
        </button>
        <button type="button" class="tools-update" data-action="open-update" data-update-card>
          <span class="update-ico">${icon('refresh')}</span>
          <span class="row-main"><span class="row-title">在线更新</span><span class="row-sub">${avail ? `发现新版本 v${esc(latestVersion(runtime.update))} · 点击查看` : `当前 v${esc(APP_INFO.versionName)} · 从 GitHub Releases 检查`}</span></span>
          ${avail ? '<span class="update-dot" aria-label="发现新版本"></span>' : '<span class="chev">' + icon('chevron') + '</span>'}
        </button>
        <div class="list-footer-note">原型版本 v${esc(APP_INFO.versionName)} · 数据仅保存在本机</div>
      </div>
    </section>`;
  }

  // ---------------------------------------------------------------------------------------------
  // Settings + settings detail
  // ---------------------------------------------------------------------------------------------

  const SETTINGS_ITEMS = [
    { key: 'devices', icon: 'device', title: '已关联的设备', sub: '在其他设备使用 ChatDesk' },
    { key: 'account', icon: 'key', title: '账户', sub: '安全通知、更改号码' },
    { key: 'privacy', icon: 'lock', title: '隐私', sub: '拉黑的账户、限时消息' },
    { key: 'lists', icon: 'list', title: '列表', sub: '管理用户和群组' },
    { key: 'chats', icon: 'chat', title: '聊天', sub: '主题、壁纸、聊天记录' },
    { key: 'activity', icon: 'calendar', title: '活动', sub: '查看和管理活动' },
    { key: 'notifications', icon: 'bell', title: '通知', sub: '消息、群组和铃声' },
    { key: 'storage', icon: 'storage', title: '存储空间和数据', sub: '网络使用情况、自动下载' },
    { key: 'social', icon: 'link', title: '社交关联', sub: '将内容关联到更多顾客渠道' },
    { key: 'update', icon: 'refresh', title: '在线更新', sub: '从 GitHub Releases 检查升级' },
    { key: 'about', icon: 'info', title: '关于原型', sub: '版本信息、开源仓库与免责声明' }
  ];

  function settingsView() {
    const profile = `<div class="settings-profile">
      <button type="button" class="row-hit grow" data-action="open-profile">
        <span class="avatar own" aria-hidden="true">C</span>
        <span class="row-main"><span class="profile-name">Ctomall</span><span class="profile-handle">@ctomall1</span></span>
      </button>
      <button type="button" class="icon-btn" data-action="open-qr" aria-label="二维码名片">${icon('qr')}</button>
      <button type="button" class="icon-btn" data-action="open-profile-plus" aria-label="添加个人状态">${icon('plus')}</button>
    </div>`;
    return `<section class="screen screen-enter">
      <header class="sub-head">
        <button type="button" class="icon-btn" data-action="back" aria-label="返回">${icon('back')}</button>
        <h1 class="page-title">设置</h1>
        <div class="settings-head-actions">
          <button type="button" class="icon-btn" data-action="open-settings-search" aria-label="搜索设置">${icon('search')}</button>
        </div>
      </header>
      <div class="scroll settings-scroll">
        ${profile}
        <div class="settings-group">${SETTINGS_ITEMS.slice(0, 4).map((i) => settingsRowHTML(i)).join('')}</div>
        <div class="settings-group">${SETTINGS_ITEMS.slice(4, 7).map((i) => settingsRowHTML(i)).join('')}</div>
        <div class="settings-group">${SETTINGS_ITEMS.slice(7).map((i) => settingsRowHTML(i)).join('')}</div>
        <div class="list-footer-note">ChatDesk 原型 v${esc(APP_INFO.versionName)} · 非 WhatsApp 官方客户端</div>
      </div>
    </section>`;
  }

  function settingSwitchRow(path, title, sub) {
    return `<div class="setting-switch-row">
      <span class="grow"><span class="row-title">${esc(title)}</span>${sub ? `<span class="row-sub">${esc(sub)}</span>` : ''}</span>
      <button type="button" class="switch" role="switch" aria-label="${esc(title)}" aria-checked="${!!getNestedSetting(path)}" data-action="toggle-setting" data-setting="${esc(path)}"></button>
    </div>`;
  }

  function settingsDetailContent(key) {
    if (key === 'devices') {
      return `<div class="detail-content">
        <div class="info-card center">
          <span class="info-icon">${icon('device')}</span>
          <h2 style="margin-top:12px">已关联的设备</h2>
          <p>在其他设备上使用 ChatDesk。原型不会真的关联设备。</p>
        </div>
        <div class="info-card">
          <div class="info-row"><span class="info-icon">${icon('device')}</span><span class="grow"><div class="row-title">本机 · Android</div><div class="row-sub">当前设备</div></span><span class="chip green">活跃</span></div>
          <div class="info-row"><span class="info-icon">${icon('device')}</span><span class="grow"><div class="row-title">Windows 桌面端</div><div class="row-sub">未关联</div></span></div>
        </div>
        <button type="button" class="btn soft block" data-action="toast" data-message="关联新设备在完整版中提供">${icon('plus', 'sm')} 关联新设备</button>
      </div>`;
    }
    if (key === 'account') {
      return `<div class="detail-content">
        <div class="info-card">
          <h3>账户</h3>
          <div class="info-row" style="margin-top:5px"><span class="info-label">号码</span><span class="info-value">+86 138 0000 8882</span></div>
          <div class="info-row"><span class="info-label">两步验证</span><span class="chip green">已开启</span></div>
          <div class="info-row"><span class="info-label">账号类型</span><span class="info-value">商业账户 · 原型</span></div>
        </div>
        <div class="callout accent">${icon('shield')}<span>平台不会在普通聊天中要求你点击外链验证账号。请只通过官方入口管理账户。</span></div>
        <button type="button" class="btn soft block" data-action="toast" data-message="账户安全设置在原型中为只读示例">管理账户安全</button>
      </div>`;
    }
    if (key === 'privacy') {
      return `<div class="detail-content">
        <div class="info-card">
          ${settingSwitchRow('privacy.receipts', '已读回执', '对方能看到你已读取消息')}
          ${settingSwitchRow('privacy.presence', '显示在线状态', '让联系人知道你当前在线')}
        </div>
        <div class="callout">${icon('info')}<span>这些开关只改变本原型的界面提示，不会影响真实网络中的任何账号。</span></div>
        <div class="info-card"><h3>已拉黑的账户</h3><p>被拉黑的演示联系人可在其资料页解除拉黑。</p></div>
      </div>`;
    }
    if (key === 'lists') {
      return `<div class="detail-content">
        <div class="info-card">
          <div class="info-row"><span class="info-icon">${icon('users')}</span><span class="grow"><div class="row-title">VIP 客户</div><div class="row-sub">12 位联系人</div></span>${icon('chevron')}</div>
          <div class="info-row"><span class="info-icon">${icon('users')}</span><span class="grow"><div class="row-title">待跟进</div><div class="row-sub">5 位联系人</div></span>${icon('chevron')}</div>
        </div>
        <p class="section-caption" style="padding:0 4px">列表用于分组管理联系人与群组，便于批量发送更新。</p>
        <button type="button" class="btn soft block" data-action="toast" data-message="列表管理在完整版中提供">${icon('plus', 'sm')} 新建列表</button>
      </div>`;
    }
    if (key === 'chats') {
      const theme = state.settings.theme || 'light';
      const option = (value, label, desc, preview) => `<button type="button" class="theme-option ${theme === value ? 'active' : ''}" data-action="set-theme" data-value="${value}">
        <span class="theme-preview ${value}"></span><span class="grow"><span class="row-title">${esc(label)}</span><span class="row-sub">${esc(desc)}</span></span>${theme === value ? `<span class="chip green">当前</span>` : ''}
      </button>`;
      return `<div class="detail-content">
        <div class="info-card">
          <h3>外观主题</h3><p style="margin-bottom:12px">选择界面配色。深色模式只改变视觉，不会改变本地演示数据。</p>
          <div class="theme-options">
            ${option('light', '浅色', '接近参考截图的明亮界面', 'light')}
            ${option('dark', '深色', '低亮度环境更舒适', 'dark')}
            ${option('system', '跟随系统', '随 Android 的深色模式切换', 'system')}
          </div>
        </div>
        <div class="info-card">
          <h3>聊天记录</h3>
          <p>本原型的会话与消息全部保存在这台设备的 WebView 本地存储中，不会上传云端。</p>
        </div>
        <button type="button" class="btn soft block" data-action="toast" data-message="聊天记录备份在原型中未接入">${icon('download', 'sm')} 导出聊天记录（原型占位）</button>
      </div>`;
    }
    if (key === 'activity') {
      return `<div class="detail-content">
        <div class="info-card">
          <h2>活动</h2><p>查看你发起或参与的活动。原型展示两条本地示例。</p>
          <div class="info-row"><span class="info-icon">${icon('calendar')}</span><span class="grow"><div class="row-title">冬日香氛上新</div><div class="row-sub">12 月 20 日 · 10 人已报名</div></span></div>
          <div class="info-row"><span class="info-icon">${icon('calendar')}</span><span class="grow"><div class="row-title">周末灵感市集</div><div class="row-sub">12 月 22 日 · 已结束</div></span></div>
        </div>
        <button type="button" class="btn soft block" data-action="toast" data-message="创建活动在完整版中提供">${icon('plus', 'sm')} 创建活动</button>
      </div>`;
    }
    if (key === 'notifications') {
      return `<div class="detail-content">
        <div class="info-card">
          ${settingSwitchRow('notifications.messages', '消息通知', '有新消息时提醒我')}
          ${settingSwitchRow('notifications.previews', '通知中显示消息预览', '在通知栏中显示内容摘要')}
          ${settingSwitchRow('notifications.groups', '群组通知', '接收群组和社群的动态')}
        </div>
        <div class="callout">${icon('bell')}<span>这是界面原型，不会真的请求 Android 通知权限或发送系统通知。</span></div>
      </div>`;
    }
    if (key === 'storage') {
      return `<div class="detail-content">
        <div class="info-card">
          <div class="row"><span class="grow"><h3>本机存储</h3><p>原型数据与更新安装包缓存</p></span><span class="chip">约 0.4 MB</span></div>
          <div class="stat-bar"><span style="width:18%"></span></div>
          <p style="font-size:12px;color:var(--text-3);margin-top:8px">演示用量，不代表真实设备存储统计。</p>
        </div>
        <div class="info-card">${settingSwitchRow('storage.autoDownload', '自动下载更新', '检查到新版本后仍需点击“一键升级”')}</div>
        <button type="button" class="btn soft block" data-action="toast" data-message="缓存清理在原型中为演示操作">清理更新缓存（原型占位）</button>
      </div>`;
    }
    if (key === 'social') {
      return `<div class="detail-content">
        <div class="info-card center"><span class="info-icon">${icon('link')}</span><h2 style="margin-top:12px">关联更多渠道</h2><p>把商品目录与推广内容同步到更多顾客触点。</p></div>
        <button type="button" class="btn soft block" data-action="toast" data-message="渠道关联在原型中未接入">${icon('globe', 'sm')} 查看可关联渠道</button>
      </div>`;
    }
    return `<div class="detail-content"><div class="info-card"><p>该设置在原型中暂以静态示例展示。</p></div></div>`;
  }

  function settingsDetailView(params) {
    const key = params.key || 'devices';
    const item = SETTINGS_ITEMS.find((i) => i.key === key) || { title: '设置' };
    return `<section class="screen screen-enter">
      <header class="sub-head border">
        <button type="button" class="icon-btn" data-action="back" aria-label="返回">${icon('back')}</button>
        <h1 class="page-title">${esc(item.title)}</h1>
      </header>
      <div class="scroll detail-scroll">${settingsDetailContent(key)}</div>
    </section>`;
  }

  // ---------------------------------------------------------------------------------------------
  // Chat detail
  // ---------------------------------------------------------------------------------------------

  function messageMetaHTML(msg) {
    let tick = '';
    if (msg.from === 'me') {
      const status = msg.status || 'sent';
      tick = `<span class="tick ${status === 'read' ? 'read' : ''}">${icon(status === 'sent' ? 'check' : 'doublecheck', 'xs')}</span>`;
    }
    return `<span>${esc(msg.time || '')}</span>${tick}`;
  }

  function messageHTML(msg, chat) {
    const mine = msg.from === 'me';
    if (msg.type === 'image') {
      return `<div class="msg-row ${mine ? 'me' : ''}" data-msg-id="${esc(msg.id)}">
        <div class="bubble image-bubble">
          <div class="image-photo ${esc(msg.variant || 'g1')}">${icon('image')}</div>
          <div class="image-caption">${esc(msg.text || '图片')}</div>
          <div class="msg-meta">${messageMetaHTML(msg)}</div>
        </div>
      </div>`;
    }
    if (msg.type === 'location') {
      return `<div class="msg-row ${mine ? 'me' : ''}" data-msg-id="${esc(msg.id)}">
        <div class="bubble location-bubble">
          <div class="mini-map"><span class="map-pin">${icon('pin')}</span></div>
          <div class="loc-title">${esc(msg.title || '共享位置')}</div>
          <div class="loc-sub">${esc(msg.subtitle || '')}</div>
          <div class="msg-meta">${messageMetaHTML(msg)}</div>
        </div>
      </div>`;
    }
    const sender = !mine && (chat.kind === 'group' || chat.kind === 'community') && msg.sender
      ? `<div class="bubble-sender">${esc(msg.sender)}</div>` : '';
    const risk = msg.riskAction
      ? `<button type="button" class="risk-cta" data-action="risk-link">${icon('external', 'xs')}<span>${esc(msg.riskAction)}</span></button>` : '';
    return `<div class="msg-row ${mine ? 'me' : ''}" data-msg-id="${esc(msg.id)}">
      <div class="bubble ${msg.riskAction ? 'risk-bubble' : ''}">
        ${sender}
        <div class="${msg.riskAction ? 'risk-copy' : 'msg-copy'}">${esc(msg.text || '')}</div>
        ${risk}
        <div class="msg-meta">${messageMetaHTML(msg)}</div>
      </div>
    </div>`;
  }

  function safetyCardHTML(chat) {
    return `<div class="safety-card">
      <span class="safety-icon">${icon('warning')}</span>
      <div class="safety-copy">
        <div class="safety-title">留意可疑的账号验证消息</div>
        <div class="safety-desc">商业账户并不等于官方认证。平台不会通过普通聊天要求你点击外链验证账号，请勿提供验证码或密码。</div>
        <div class="safety-actions">
          <button type="button" class="text-btn" data-action="report-chat" data-id="${esc(chat.id)}">${chat.reported ? '已举报' : '举报'}</button>
          <button type="button" class="text-btn danger" data-action="block-chat" data-id="${esc(chat.id)}">${chat.blocked ? '已拉黑' : '拉黑'}</button>
        </div>
      </div>
    </div>`;
  }

  function dayLabelForChat(chatId) {
    const list = state.messages[chatId] || [];
    const last = list[list.length - 1];
    const time = last && last.time ? last.time : '';
    if (/^\d{1,2}:\d{2}$/.test(time)) return '今天';
    if (time.startsWith('昨天')) return '昨天';
    const dateMatch = time.match(/^(\d{1,2})\/(\d{1,2})/);
    if (dateMatch) return `${Number(dateMatch[1])}月${Number(dateMatch[2])}日`;
    return '最近';
  }

  function renderMessagesHTML(chat) {
    const messages = state.messages[chat.id] || [];
    let html = `<div class="day-chip">${esc(dayLabelForChat(chat.id))}</div>`;
    if (chat.risk) html += safetyCardHTML(chat);
    if (!messages.length) {
      html += emptyState('chat', '发条消息打个招呼吧', '这是本地交互原型，不会发送到真实网络。');
    } else {
      html += messages.map((m) => messageHTML(m, chat)).join('');
    }
    return html;
  }

  function composerHTML(chat) {
    return `<form id="composer" class="composer" autocomplete="off">
      <div class="composer-box">
        <button type="button" class="composer-icon" data-action="open-emoji" data-id="${esc(chat.id)}" aria-label="表情">${icon('smile')}</button>
        <textarea id="messageInput" rows="1" placeholder="${chat.kind === 'self' ? '给自己发消息' : '消息'}" aria-label="输入消息"></textarea>
        <button type="button" class="composer-icon" data-action="open-attach" data-id="${esc(chat.id)}" aria-label="添加附件">${icon('paperclip')}</button>
        <button type="button" class="composer-icon" data-action="toast" data-message="相机入口为原型占位" aria-label="相机">${icon('camera')}</button>
      </div>
      <button type="button" id="micBtn" class="composer-round" data-action="voice-note" aria-label="语音消息">${icon('mic')}</button>
      <button type="submit" id="sendBtn" class="composer-round" hidden aria-label="发送消息">${icon('send')}</button>
    </form>`;
  }

  function chatView(params) {
    const chat = chatById(params.id);
    if (!chat) {
      return `<section class="screen"><header class="sub-head"><button type="button" class="icon-btn" data-action="back" aria-label="返回">${icon('back')}</button><h1 class="page-title">会话不存在</h1></header><div class="scroll">${emptyState('chat', '找不到这个会话', '它可能在重置演示数据时被移除了。')}</div></section>`;
    }
    const statusLine = chat.kind === 'community'
      ? `社群 · ${chat.subtitle || 'General'}`
      : chat.kind === 'group' ? '群组 · 点击查看资料'
      : chat.kind === 'business' ? '业务账户 · 点击查看资料'
      : chat.kind === 'self' ? '你 · 灵感与备忘'
      : (chat.online ? '在线' : '点击查看资料');
    const videoButton = chat.kind === 'self' ? '' : `<button type="button" class="icon-btn" data-action="start-call" data-id="${esc(chat.id)}" aria-label="呼叫 ${esc(chat.name)}">${icon('video')}</button>`;
    const menuButton = chat.kind === 'self' ? '' : `<button type="button" class="icon-btn" data-action="open-menu" data-menu="chat" data-id="${esc(chat.id)}" aria-label="会话选项">${icon('more')}</button>`;
    const footer = chat.blocked
      ? `<div class="blocked-bar">${icon('block')}<span>你已拉黑 ${esc(chat.name)}</span><button type="button" class="text-btn danger" data-action="unblock-chat" data-id="${esc(chat.id)}">解除拉黑</button></div>`
      : `<div class="composer-wrap">${composerHTML(chat)}</div>`;
    return `<section class="screen screen-enter chat-screen">
      <header class="chat-head">
        <button type="button" class="icon-btn" data-action="back" aria-label="返回">${icon('back')}</button>
        <button type="button" class="chat-peer" data-action="open-contact" data-id="${esc(chat.id)}">
          ${avatarHTML(chat, 'sm')}
          <span class="chat-peer-info">
            <span class="peer-name">${esc(chat.name)}${chat.muted ? icon('bell-off', 'xs') : ''}</span>
            <span class="peer-status">${esc(statusLine)}</span>
          </span>
        </button>
        <div class="head-actions">${videoButton}${menuButton}</div>
      </header>
      <div class="messages" id="messages" aria-label="消息记录" aria-live="polite">${renderMessagesHTML(chat)}</div>
      ${footer}
    </section>`;
  }

  function scrollMessagesToBottom(smooth = false) {
    const box = $('#messages');
    if (!box) return;
    const run = () => {
      const top = box.scrollHeight;
      if (smooth && typeof box.scrollTo === 'function') box.scrollTo({ top, behavior: 'smooth' });
      else box.scrollTop = top;
    };
    requestAnimationFrame(run);
  }

  function refreshMessageMeta(chatId, msgId) {
    if (currentEntry().name !== 'chat' || currentEntry().params.id !== chatId) return;
    const message = (state.messages[chatId] || []).find((m) => m.id === msgId);
    if (!message) return;
    const row = document.querySelector(`#messages [data-msg-id="${msgId}"]`);
    if (row) {
      const meta = $('.msg-meta', row);
      if (meta) meta.innerHTML = messageMetaHTML(message);
    }
  }

  function scheduleMessageStatus(chatId, msgId) {
    setTimeout(() => {
      const msg = (state.messages[chatId] || []).find((m) => m.id === msgId);
      if (!msg) return;
      msg.status = 'delivered';
      saveState();
      refreshMessageMeta(chatId, msgId);
    }, 480);
    setTimeout(() => {
      const msg = (state.messages[chatId] || []).find((m) => m.id === msgId);
      if (!msg) return;
      msg.status = 'read';
      saveState();
      refreshMessageMeta(chatId, msgId);
    }, 1650);
  }

  function addMessage(chatId, message) {
    const chat = chatById(chatId);
    if (!chat) return;
    if (!Array.isArray(state.messages[chatId])) state.messages[chatId] = [];
    state.messages[chatId].push(message);
    chat.preview = previewOf(message);
    chat.time = nowTime();
    chat.unread = 0;
    saveState();
    const entry = currentEntry();
    if (entry.name === 'chat' && entry.params.id === chatId) {
      const box = $('#messages');
      if (box) {
        const empty = $('.empty-state', box);
        if (empty) empty.remove();
        box.insertAdjacentHTML('beforeend', messageHTML(message, chat));
        const chip = $('.day-chip', box);
        if (chip) chip.textContent = dayLabelForChat(chat.id);
        scrollMessagesToBottom(true);
      }
    }
    if (message.from === 'me') scheduleMessageStatus(chatId, message.id);
  }

  function autoResizeInput() {
    const input = $('#messageInput');
    if (!input) return;
    input.style.height = 'auto';
    input.style.height = Math.min(input.scrollHeight, 112) + 'px';
    const hasText = input.value.trim().length > 0;
    const send = $('#sendBtn'); const mic = $('#micBtn');
    if (send) send.hidden = !hasText;
    if (mic) mic.hidden = hasText;
  }

  function sendComposerText() {
    const entry = currentEntry();
    if (entry.name !== 'chat') return;
    const input = $('#messageInput');
    if (!input) return;
    const text = input.value.trim();
    if (!text) return;
    const chat = chatById(entry.params.id);
    if (!chat || chat.blocked) return;
    const message = { id: uid('m'), from: 'me', type: 'text', text, time: nowTime(), status: 'sent' };
    addMessage(chat.id, message);
    input.value = '';
    input.style.height = 'auto';
    autoResizeInput();
  }

  // ---------------------------------------------------------------------------------------------
  // Contact / business profile
  // ---------------------------------------------------------------------------------------------

  function contactView(params) {
    const chat = chatById(params.id);
    if (!chat) {
      return `<section class="screen"><header class="sub-head"><button type="button" class="icon-btn" data-action="back" aria-label="返回">${icon('back')}</button><h1 class="page-title">资料</h1></header><div class="scroll">${emptyState('person', '找不到联系人资料', '只有原型中预置的联系人可查看资料。')}</div></section>`;
    }
    const isBiz = chat.kind === 'business';
    const role = chat.kind === 'business' ? '业务账户' : chat.kind === 'group' ? '群组' : chat.kind === 'community' ? '社群' : chat.kind === 'self' ? '你自己' : '联系人';
    const badges = [
      `<span class="chip">${esc(role)}</span>`,
      chat.risk ? '<span class="chip red">风险示例</span>' : '',
      chat.inContacts ? '<span class="chip green">已添加为联系人</span>' : ''
    ].join('');
    const businessMeta = (isBiz || chat.risk) ? `<div class="contact-meta">
      <span class="settings-icon">${icon(chat.risk ? 'warning' : 'info')}</span>
      <div><div class="contact-meta-title">${chat.risk ? '可疑的验证请求' : '业务账户'}</div>
        <div class="contact-meta-sub">${chat.risk
          ? '这条消息以“账号异常”为由要求你完成验证。真实产品应明确警示并阻止点击外链；原型中点击“开始验证”只会显示风险说明。'
          : '此账户使用 ChatDesk Business。商业账户并不等同于官方认证，请留意可疑的验证请求。'}</div></div>
    </div>` : '';
    const moreButton = chat.kind === 'self' ? '' : `<button type="button" class="icon-btn" data-action="open-menu" data-menu="contact" data-id="${esc(chat.id)}" aria-label="资料选项">${icon('more')}</button>`;
    return `<section class="screen screen-enter">
      <header class="sub-head">
        <button type="button" class="icon-btn" data-action="back" aria-label="返回">${icon('back')}</button>
        <div class="grow"></div>${moreButton}
      </header>
      <div class="scroll contact-scroll">
        <div class="contact-hero">
          ${avatarHTML(chat, 'xl')}
          <h1 class="contact-name">${esc(chat.name)}</h1>
          <div class="contact-number">${esc(chat.phone || (chat.kind === 'group' || chat.kind === 'community' ? chat.memberCount || '本地演示群组' : '原型联系人'))}</div>
          <div class="contact-badges">${badges}</div>
          <div class="contact-actions">
            <button type="button" class="round-action" data-action="share-contact" data-id="${esc(chat.id)}"><span class="circle">${icon('share')}</span><span>分享</span></button>
            <button type="button" class="round-action" data-action="search-chat-messages" data-id="${esc(chat.id)}"><span class="circle">${icon('search')}</span><span>搜索</span></button>
          </div>
        </div>
        ${businessMeta}
        <div class="contact-group">
          <button type="button" class="contact-row" data-action="toast" data-message="列表与备注编辑在完整版中提供">${icon('list')}<span class="grow">添加到列表</span></button>
          <button type="button" class="contact-row" data-action="toast" data-message="备注编辑在完整版中提供">${icon('pencil')}<span class="grow">添加备注</span></button>
        </div>
        <div class="contact-group">
          <button type="button" class="contact-row" data-action="toggle-contact" data-id="${esc(chat.id)}">${icon(chat.inContacts ? 'check' : 'user-plus')}<span class="grow">${chat.inContacts ? '从联系人中移除' : '添加到联系人'}</span></button>
        </div>
        <div class="contact-group">
          <button type="button" class="contact-row" data-action="toast" data-message="通知设置仅作原型演示">${icon('bell')}<span class="grow">通知</span></button>
          <button type="button" class="contact-row" data-action="toast" data-message="影音内容可见度仅作原型演示">${icon('image')}<span class="grow">影音内容可见度</span></button>
          <div class="contact-row">
            ${icon('lock')}
            <span class="grow"><span class="row-title" style="display:block">聊天锁定</span><span class="contact-caption">在这台设备上锁定并隐藏此聊天。</span></span>
            <button type="button" class="switch" role="switch" aria-label="聊天锁定" aria-checked="${!!chat.locked}" data-action="toggle-chat-lock" data-id="${esc(chat.id)}"></button>
          </div>
        </div>
        <div class="contact-group note">没有共同群组</div>
        <div class="contact-group">
          <button type="button" class="contact-row" data-action="toast" data-message="群组创建在完整版中提供">${icon('users')}<span class="grow">与 ${esc(chat.name)} 建立群组</span></button>
          <button type="button" class="contact-row" data-action="toast" data-message="群组管理在完整版中提供">${icon('user-plus')}<span class="grow">添加到群组</span></button>
        </div>
        <div class="contact-group danger">
          <button type="button" class="contact-row" data-action="block-chat" data-id="${esc(chat.id)}">${icon('block')}<span class="grow">${isBiz ? '拉黑商家' : '拉黑联系人'}</span></button>
          <button type="button" class="contact-row" data-action="report-chat" data-id="${esc(chat.id)}">${icon('flag')}<span class="grow">${isBiz ? '举报商家' : '举报'}</span></button>
        </div>
        ${chat.blocked ? `<div class="detail-content" style="padding-top:0"><button type="button" class="btn soft block" data-action="unblock-chat" data-id="${esc(chat.id)}">解除拉黑</button></div>` : ''}
        <div class="list-footer-note">以上操作只会修改本地演示状态</div>
      </div>
    </section>`;
  }

  // ---------------------------------------------------------------------------------------------
  // Tools feature pages
  // ---------------------------------------------------------------------------------------------

  const FEATURE_META = {
    catalog: { icon: 'catalog', title: '目录', sub: '显示产品与服务' },
    promo: { icon: 'megaphone', title: '推广', sub: '把内容带到对话里' },
    quickReplies: { icon: 'bolt', title: '快速回复', sub: '管理常用消息' },
    greeting: { icon: 'chat', title: '问候消息', sub: '自动欢迎新顾客' },
    away: { icon: 'clock', title: '离开消息', sub: '离开时自动回复' },
    activity: { icon: 'calendar', title: '活动', sub: '查看和管理活动' }
  };

  function catalogContent() {
    const items = [
      { c: 'c1', g: '01', name: '冬日香氛蜡烛', price: '¥128' },
      { c: 'c2', g: '02', name: '常青礼品套装', price: '¥268' },
      { c: 'c3', g: '03', name: '手作木质挂饰', price: '¥68' }
    ];
    return `<div class="info-card"><div class="row"><span class="info-icon">${icon('catalog')}</span><div><h3>目录</h3><p>让顾客在聊天里浏览商品与服务。</p></div></div></div>
      <div class="catalog-grid">${items.map((it) => `<div class="catalog-item"><div class="catalog-thumb ${it.c}">${it.g}</div><div class="catalog-info"><div class="catalog-name">${it.name}</div><div class="catalog-price">${it.price} · 示例商品</div></div></div>`).join('')}</div>
      <button type="button" class="btn soft block" data-action="toast" data-message="商品编辑在完整版中提供">${icon('plus', 'sm')} 管理商品</button>`;
  }

  function autoReplyContent(kind) {
    const isGreeting = kind === 'greeting';
    const enabled = !!state.settings[kind].enabled;
    return `<div class="info-card">${settingSwitchRow(`${kind}.enabled`, isGreeting ? '开启问候消息' : '开启离开消息', isGreeting ? '新顾客第一次联系时自动发送' : '不在线时自动告知顾客')}</div>
      <div class="info-card">
        <h3>${isGreeting ? '问候内容' : '离开内容'}</h3>
        <p>这段文字只保存在本机，用于展示设置交互。</p>
        <div class="form-field"><label for="${kind}Text">消息文字</label><textarea id="${kind}Text" class="text-area" maxlength="180">${esc(state.settings[kind].text || '')}</textarea></div>
        <div class="button-row" style="margin-top:12px"><button type="button" class="btn accent" data-action="save-${kind}">${icon('check', 'sm')} 保存${isGreeting ? '问候' : '离开'}消息</button><span class="chip ${enabled ? 'green' : ''}">${enabled ? '当前已开启' : '当前未开启'}</span></div>
      </div>`;
  }

  function quickRepliesContent() {
    return `<div class="info-card">
        <h3>已保存的快速回复</h3>
        <p>在会话的附件面板中点击“快速回复”即可选用。</p>
        <div style="margin-top:6px">
          ${state.settings.quickReplies.map((reply, i) => `<div class="info-row"><span class="info-icon" style="width:34px;height:34px;border-radius:11px">${icon('bolt', 'sm')}</span><span class="grow info-label selectable">${esc(reply)}</span><button type="button" class="icon-btn tiny" data-action="delete-quick-reply" data-index="${i}" aria-label="删除快速回复">${icon('close', 'sm')}</button></div>`).join('') || '<p>还没有快速回复。</p>'}
        </div>
      </div>
      <div class="info-card">
        <h3>添加快速回复</h3>
        <div class="form-field"><label for="newQuickReply">消息文字</label><textarea id="newQuickReply" class="text-area" maxlength="120" placeholder="例如：好的，马上为您处理。"></textarea></div>
        <div class="button-row" style="margin-top:12px"><button type="button" class="btn accent" data-action="add-quick-reply">${icon('plus', 'sm')} 添加</button></div>
      </div>`;
  }

  function featureView(params) {
    const key = params.key || 'promo';
    const meta = FEATURE_META[key] || { icon: 'sparkle', title: '功能演示', sub: '' };
    let content = '';
    if (key === 'catalog') content = catalogContent();
    else if (key === 'greeting' || key === 'away') content = autoReplyContent(key);
    else if (key === 'quickReplies') content = quickRepliesContent();
    else if (key === 'promo') {
      content = `<div class="info-card center"><span class="info-icon">${icon('megaphone')}</span><h2 style="margin-top:12px">把内容带到对话里</h2><p>通过“推广”把商品或服务呈现给对新消息感兴趣的顾客。原型不接入真实广告系统。</p></div>
        <div class="info-card">
          <div class="info-row"><span class="chip dark">1</span><span class="grow"><div class="row-title">选择目标</div><div class="row-sub">从已有会话或顾客标签开始</div></span></div>
          <div class="info-row"><span class="chip dark">2</span><span class="grow"><div class="row-title">组合内容</div><div class="row-sub">一段文字、一张卡片或一个目录</div></span></div>
          <div class="info-row"><span class="chip dark">3</span><span class="grow"><div class="row-title">查看效果</div><div class="row-sub">在“工具”首页查看过去 7 天的数据</div></span></div>
        </div>
        <button type="button" class="btn accent block" data-action="toast" data-message="创建推广在完整版中提供">${icon('plus', 'sm')} 创建推广</button>`;
    } else if (key === 'activity') {
      content = `<div class="info-card center"><span class="info-icon">${icon('calendar')}</span><h2 style="margin-top:12px">活动</h2><p>查看你发起或参与的活动，原型展示两条本地示例。</p></div>
        <div class="info-card">
          <div class="info-row"><span class="info-icon">${icon('calendar')}</span><span class="grow"><div class="row-title">冬日香氛上新</div><div class="row-sub">12 月 20 日 · 10 人已报名</div></span><span class="chip green">进行中</span></div>
          <div class="info-row"><span class="info-icon">${icon('calendar')}</span><span class="grow"><div class="row-title">周末灵感市集</div><div class="row-sub">12 月 22 日 · 已结束</div></span></div>
        </div>
        <button type="button" class="btn soft block" data-action="toast" data-message="创建活动在完整版中提供">${icon('plus', 'sm')} 创建活动</button>`;
    } else {
      content = `<div class="info-card"><h2>${esc(meta.title)}</h2><p>这是用于展示交互的原型页面。</p></div>`;
    }
    return `<section class="screen screen-enter">
      <header class="sub-head border">
        <button type="button" class="icon-btn" data-action="back" aria-label="返回">${icon('back')}</button>
        <h1 class="page-title">${esc(meta.title)}</h1>
      </header>
      <div class="scroll detail-scroll"><div class="detail-content">${content}</div></div>
    </section>`;
  }

  // ---------------------------------------------------------------------------------------------
  // GitHub update page
  // ---------------------------------------------------------------------------------------------

  function updateStepsHTML(snap) {
    const s = snap.state || 'idle';
    const labels = ['检查', '下载', '校验', '安装'];
    let done = 0;
    let current = -1;
    if (s === 'checking') current = 0;
    else if (s === 'available') done = 1;
    else if (s === 'downloading') { done = 1; current = 1; }
    else if (s === 'verifying') { done = 2; current = 2; }
    else if (s === 'needs_permission' || s === 'installing' || s === 'ready') { done = 3; current = 3; }
    else if (s === 'up_to_date') done = 1;
    else if (s === 'error') current = 0;
    return labels.map((label, i) => `<span class="step ${i < done ? 'done' : ''} ${i === current ? 'current' : ''}">${label}</span>`).join('');
  }

  function updateBodyHTML(snap) {
    const s = snap.state || 'idle';
    const latest = snap.latest;
    const cur = snap.currentVersionName || APP_INFO.versionName;
    const curCode = snap.currentVersionCode || APP_INFO.versionCode;
    const latestName = latest ? latest.versionName : '';
    const total = snap.progressTotal || (latest ? latest.sizeBytes : 0) || 0;
    const bytes = snap.progressBytes || 0;
    const pct = total > 0 ? Math.max(0, Math.min(100, Math.round(bytes / total * 100))) : 0;
    const card = (tone, art, title, desc, extra = '') => `<div class="update-status-card" data-tone="${tone}">
      <div class="status-topline"><span class="status-art">${art}</span><div class="grow"><h2 class="status-title">${title}</h2><p class="status-desc">${desc}</p></div></div>
      ${extra}
    </div>`;
    const actions = (inner) => `<div class="update-actions">${inner}</div>`;
    const notes = latest && latest.notes ? `<div class="release-notes selectable">${esc(latest.notes)}</div>` : '';
    if (s === 'checking') {
      return card('checking', '<span class="spinner"></span>', '正在检查更新', '正在连接 GitHub Releases，读取最新版本与校验清单…');
    }
    if (s === 'available') {
      if (!latest) return updateBodyHTML({ ...snap, state: 'error', message: '更新数据不完整，请重试' });
      return card('available', icon('sparkle'), `发现新版本 v${esc(latestName)}`,
        `当前 v${esc(cur)} · ${formatBytes(latest.sizeBytes)} · ${formatDate(latest.publishedAt)}`, `${notes}${actions(`
          <button type="button" class="btn primary" data-action="download-update">${icon('download', 'sm')} 一键升级</button>
          <button type="button" class="btn ghost" data-action="open-latest-release">Release 页面</button>
        `)}`);
    }
    if (s === 'downloading') {
      return card('downloading', '<span class="spinner"></span>', `正在下载 v${esc(latestName)}`,
        '安装包来自 GitHub Releases；下载完成后会自动校验。', `
        <div class="progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}"><div class="progress-bar" style="width:${pct}%"></div></div>
        <div class="progress-info"><span>${formatBytes(bytes)} / ${formatBytes(total)}</span><span>${pct}%</span></div>
        ${actions('<button type="button" class="btn soft" data-action="cancel-download">取消下载</button>')}`);
    }
    if (s === 'verifying') {
      return card('verifying', '<span class="spinner"></span>', '正在校验安装包', '确认 SHA-256、包名、版本号和签名证书与当前应用一致…', `
        <div class="progress"><div class="progress-bar" style="width:100%"></div></div>
        <div class="progress-info"><span>${formatBytes(total)}</span><span>校验中</span></div>`);
    }
    if (s === 'needs_permission') {
      return card('needs_permission', icon('warning'), '需要允许安装未知应用',
        'Android 会打开本应用的安装权限页。请允许“安装未知应用”，返回后会自动继续。', `
        <div class="callout warn" style="margin-top:12px">${icon('shield')}<span>这是 Android 的系统安全限制：应用不能静默安装更新，必须由你确认。</span></div>
        ${actions('<button type="button" class="btn primary" data-action="install-update">去开启权限</button>')}`);
    }
    if (s === 'installing') {
      return card('installing', '<span class="spinner"></span>', '已打开系统安装器',
        '请在系统界面确认安装。安装完成后重新打开应用即可使用新版。', `
        <div class="callout accent" style="margin-top:12px">${icon('info')}<span>如果安装器没有出现，可点击下方按钮再次打开。</span></div>
        ${actions('<button type="button" class="btn soft" data-action="install-update">再次打开安装器</button>')}`);
    }
    if (s === 'ready') {
      return card('ready', icon('shield'), '安装包已就绪',
        snap.message || '系统安装器尚未完成安装，可再次打开并确认。', actions(`
          <button type="button" class="btn primary" data-action="install-update">${icon('download', 'sm')} 立即安装</button>
          <button type="button" class="btn ghost" data-action="check-update">重新检查</button>`));
    }
    if (s === 'up_to_date') {
      return card('up_to_date', icon('check'), '当前已是最新版本',
        `已安装 v${esc(cur)}（build ${esc(curCode)}）· ${esc(relativeChecked(snap.checkedAt))}`, actions(`
          <button type="button" class="btn soft" data-action="check-update">${icon('refresh', 'sm')} 重新检查</button>
          <button type="button" class="btn ghost" data-action="open-releases-page">浏览所有 Release</button>`));
    }
    if (s === 'error') {
      return card('error', icon('warning'), '更新未完成', esc(snap.message || '操作失败，请稍后重试'), actions(`
        ${latest ? `<button type="button" class="btn primary" data-action="download-update">重新下载</button>` : ''}
        <button type="button" class="btn ${latest ? 'soft' : 'primary'}" data-action="check-update">重新检查</button>`));
    }
    return card('idle', icon('refresh'), '检查 GitHub 更新',
      '从公开仓库的 Latest Release 获取 APK，并在本机校验 SHA-256 与签名证书。', actions(`
        <button type="button" class="btn primary" data-action="check-update">${icon('refresh', 'sm')} 检查更新</button>
        <button type="button" class="btn ghost" data-action="open-releases-page">Releases</button>`));
  }

  function productLineHTML() {
    return `<div class="product-line" style="padding:4px 20px 0">
      <span class="product-mark">${icon('chat')}</span>
      <div><div class="product-name">ChatDesk 原型</div><div class="product-sub">v${esc(APP_INFO.versionName)} · build ${esc(APP_INFO.versionCode)}</div></div>
      <span class="chip" style="margin-left:auto">交互原型</span>
    </div>`;
  }

  function updateView() {
    const snap = runtime.update;
    return `<section class="screen screen-enter">
      <header class="sub-head">
        <button type="button" class="icon-btn" data-action="back" aria-label="返回">${icon('back')}</button>
        <h1 class="page-title">在线更新</h1>
        <div class="settings-head-actions"><button type="button" class="icon-btn" data-action="open-releases-page" aria-label="打开 GitHub Releases">${icon('external')}</button></div>
      </header>
      <div class="scroll">
        ${productLineHTML()}
        <div class="update-steps" id="updateSteps">${updateStepsHTML(snap)}</div>
        <div class="update-wrap">
          <div id="updateBody">${updateBodyHTML(snap)}</div>
          <div class="info-card">
            <div class="row"><span class="product-mark small">${icon('chat')}</span><div class="grow"><div class="row-title">更新来源</div><div class="row-sub">公开仓库的 GitHub Releases</div></div><span class="chip green">HTTPS</span></div>
            <div class="prose" style="margin-top:12px"><p>应用只请求 <code>releases/latest</code>，读取其中的 <code>update.json</code> 与 APK 资产。下载完成后再在本机做 SHA-256、包名、版本号和签名证书校验。</p></div>
            <div class="button-row" style="margin-top:10px"><button type="button" class="btn ghost small" data-action="open-releases-page">打开 Releases</button><button type="button" class="btn ghost small" data-action="open-repo">查看仓库</button></div>
          </div>
          <div class="callout">${icon('info')}<span>Android 不允许应用静默覆盖安装。这里的“一键升级”会自动完成检查、下载、校验并打开系统安装器，仍需要你在系统弹窗中确认一次。</span></div>
          <div class="repo-line"><span>${icon('link', 'xs')}</span><span class="mono">github.com/${esc(APP_INFO.otaOwner)}/${esc(APP_INFO.otaRepo)}</span><span>· 更新通道为公开只读</span></div>
        </div>
      </div>
    </section>`;
  }

  function refreshUpdateUI() {
    const snap = runtime.update;
    const body = $('#updateBody');
    const steps = $('#updateSteps');
    if (body) {
      const existing = body.querySelector('.update-status-card');
      if (snap.state === 'downloading' && existing && existing.dataset.tone === 'downloading') {
        const total = snap.progressTotal || (snap.latest ? snap.latest.sizeBytes : 0) || 0;
        const bytes = snap.progressBytes || 0;
        const pct = total > 0 ? Math.max(0, Math.min(100, Math.round(bytes / total * 100))) : 0;
        const bar = existing.querySelector('.progress-bar');
        const track = existing.querySelector('.progress');
        const info = existing.querySelectorAll('.progress-info span');
        if (bar) bar.style.width = pct + '%';
        if (track) track.setAttribute('aria-valuenow', String(pct));
        if (info.length >= 2) {
          info[0].textContent = `${formatBytes(bytes)} / ${formatBytes(total)}`;
          info[1].textContent = pct + '%';
        }
        if (steps) steps.innerHTML = updateStepsHTML(snap);
        return;
      }
      body.innerHTML = updateBodyHTML(snap);
    }
    if (steps) steps.innerHTML = updateStepsHTML(snap);
  }

  // ---------------------------------------------------------------------------------------------
  // About page
  // ---------------------------------------------------------------------------------------------

  function aboutView() {
    return `<section class="screen screen-enter">
      <header class="sub-head">
        <button type="button" class="icon-btn" data-action="back" aria-label="返回">${icon('back')}</button>
        <h1 class="page-title">关于原型</h1>
      </header>
      <div class="scroll detail-scroll">
        <div class="detail-content">
          ${productLineHTML()}
          <div class="info-card">
            <h3>这是一个设计验证原型</h3>
            <div class="prose" style="margin-top:8px">
              <p>ChatDesk 原型用来演示会话、通话、近况、工具、设置与在线更新等界面的交互。它不是 WhatsApp 官方客户端，也不连接任何真实聊天或商业服务。</p>
              <p>所有联系人、消息、电话号码、业务数据和近况内容均为<strong>虚构示例</strong>，仅保存在这台设备上。</p>
            </div>
          </div>
          <div class="info-card">
            <h3>可体验的交互</h3>
            <div class="info-row"><span class="info-icon" style="width:34px;height:34px;border-radius:11px">${icon('chat', 'sm')}</span><span class="grow"><div class="row-title">会话与附件</div><div class="row-sub">搜索会话、发送消息、快速回复、示例图片与位置</div></span></div>
            <div class="info-row"><span class="info-icon" style="width:34px;height:34px;border-radius:11px">${icon('call', 'sm')}</span><span class="grow"><div class="row-title">模拟通话</div><div class="row-sub">快捷拨号、数字键盘、接通计时与通话记录</div></span></div>
            <div class="info-row"><span class="info-icon" style="width:34px;height:34px;border-radius:11px">${icon('status', 'sm')}</span><span class="grow"><div class="row-title">近况与主题</div><div class="row-sub">浏览/发布文字近况，浅色、深色与跟随系统</div></span></div>
            <div class="info-row"><span class="info-icon" style="width:34px;height:34px;border-radius:11px">${icon('shield', 'sm')}</span><span class="grow"><div class="row-title">风险提示演示</div><div class="row-sub">可疑验证消息只显示警示，不会打开真实外链</div></span></div>
          </div>
          <div class="info-card">
            <h3>在线更新</h3>
            <p>升级器通过 GitHub Releases 检查新版本。发布新版本时保持相同的签名证书，系统才能覆盖安装。</p>
            <div class="button-row" style="margin-top:12px">
              <button type="button" class="btn soft small" data-action="open-update">${icon('refresh', 'sm')} 在线更新</button>
              <button type="button" class="btn ghost small" data-action="open-repo">${icon('external', 'sm')} GitHub 仓库</button>
            </div>
          </div>
          <div class="info-card">
            <h3>本地数据</h3>
            <p>会话、近况和设置保存在 WebView 的本地存储中。更新安装包保存在应用缓存目录，重启或清除缓存后可能需要重新下载。</p>
            <div class="button-row" style="margin-top:12px"><button type="button" class="btn ghost small" data-action="clear-demo-data">${icon('refresh', 'sm')} 清除演示数据并重置</button></div>
          </div>
          <div class="repo-line" style="padding-top:3px"><span>${icon('folder', 'xs')}</span><span class="mono">${esc(APP_INFO.otaOwner)}/${esc(APP_INFO.otaRepo)}</span><span>· 原型 v${esc(APP_INFO.versionName)} · ${esc(APP_INFO.platform === 'android-webview' ? 'Android WebView' : '浏览器预览')}</span></div>
        </div>
      </div>
    </section>`;
  }

  // ---------------------------------------------------------------------------------------------
  // Overlay primitives
  // ---------------------------------------------------------------------------------------------

  function openMenu(items) {
    runtime.overlay = { kind: 'menu', items };
    renderOverlay();
  }

  function openSheet(options) {
    runtime.overlay = {
      kind: 'sheet', title: options.title || '', subtitle: options.subtitle || '',
      html: options.html || '', focusId: options.focusId || null, copyText: options.copyText || ''
    };
    renderOverlay();
  }

  function openDialog(options) {
    runtime.overlay = {
      kind: 'dialog', title: options.title || '', body: options.body || '',
      actions: options.actions || [{ label: '知道了', className: 'fill' }]
    };
    renderOverlay();
  }

  function renderOverlay() {
    const host = $('#layers');
    if (!host) return;
    const o = runtime.overlay;
    if (!o) { host.innerHTML = ''; return; }
    let html = '';
    if (o.kind === 'menu') {
      html = `<button type="button" class="scrim clear" data-action="close-overlay" aria-label="关闭菜单"></button>
        <div class="menu-card" role="menu">
          ${o.items.map((item, index) => `<button type="button" class="menu-item ${item.danger ? 'danger' : ''} ${item.checked ? 'checked' : ''}" data-action="overlay-item" data-index="${index}" role="menuitem" ${item.disabled ? 'disabled' : ''}>
            ${item.icon ? `<span class="menu-main"><span class="menu-ico">${icon(item.icon)}</span><span>${esc(item.label)}</span></span>` : `<span>${esc(item.label)}</span>`}
            ${item.hint ? `<span class="hint">${esc(item.hint)}</span>` : ''}
          </button>`).join('')}
        </div>`;
    } else if (o.kind === 'sheet') {
      html = `<div class="sheet-layer">
        <button type="button" class="scrim" data-action="close-overlay" aria-label="关闭"></button>
        <section class="sheet" role="dialog" aria-modal="true" aria-label="${esc(o.title)}">
          <div class="sheet-grip"></div>
          <div class="sheet-head">
            <div><h2 class="sheet-title">${esc(o.title)}</h2>${o.subtitle ? `<div class="sheet-sub">${esc(o.subtitle)}</div>` : ''}</div>
            <button type="button" class="icon-btn tiny" data-action="close-overlay" aria-label="关闭">${icon('close', 'sm')}</button>
          </div>
          <div class="sheet-body">${o.html}</div>
        </section>
      </div>`;
    } else if (o.kind === 'dialog') {
      html = `<div class="dialog-layer">
        <button type="button" class="scrim" data-action="close-overlay" aria-label="关闭"></button>
        <section class="dialog" role="dialog" aria-modal="true" aria-label="${esc(o.title)}">
          <h2 class="dialog-title">${esc(o.title)}</h2>
          <p class="dialog-body">${esc(o.body)}</p>
          <div class="dialog-actions">
            ${o.actions.map((a, i) => `<button type="button" class="text-btn ${a.className || ''}" data-action="overlay-item" data-index="${i}">${esc(a.label)}</button>`).join('')}
          </div>
        </section>
      </div>`;
    } else if (o.kind === 'story') {
      html = storyViewerHTML();
    } else if (o.kind === 'call') {
      html = callScreenHTML();
    }
    host.innerHTML = html;
    if (o.focusId) {
      setTimeout(() => {
        const field = document.getElementById(o.focusId);
        if (field) {
          try { field.focus({ preventScroll: true }); } catch (e) { field.focus(); }
        }
      }, 90);
    }
  }

  function closeOverlay() {
    const o = runtime.overlay;
    if (!o) return;
    if (o.kind === 'call') { endCall(); return; }
    if (o.kind === 'story') { closeStory(); return; }
    runtime.overlay = null;
    renderOverlay();
  }

  function closeOverlayIfOpen() {
    if (runtime.overlay) closeOverlay();
  }

  // ---------------------------------------------------------------------------------------------
  // Menus
  // ---------------------------------------------------------------------------------------------

  function showChatListMenu() {
    openMenu([
      { label: '推广', onClick: () => navigate('feature', { key: 'promo' }) },
      { label: '新建群组', onClick: () => showToast('新建群组在完整版中提供') },
      { label: '创建新群发', onClick: () => showToast('群发选择器在完整版中提供') },
      { label: '社群', onClick: () => navigate('chat', { id: 'community-general' }) },
      { label: '列表', onClick: () => navigate('settings-detail', { key: 'lists' }) },
      { label: '已关联的设备', onClick: () => navigate('settings-detail', { key: 'devices' }) },
      { label: '已加星标', onClick: () => showToast('没有已加星标的会话') },
      { label: '全部已读', onClick: () => { state.chats.forEach((c) => { c.unread = 0; }); saveState(); renderView({ preserveScroll: true, animate: false }); showToast('已全部标为已读'); } },
      { label: '活动', onClick: () => navigate('feature', { key: 'activity' }) },
      { label: '设置', onClick: () => navigate('settings') }
    ]);
  }

  function showCallsMenu() {
    openMenu([
      { label: '清除通话记录', danger: true, onClick: () => openDialog({
        title: '清除全部通话记录？', body: '此操作只会清除本地演示数据中的通话记录，不影响会话与近况。',
        actions: [{ label: '取消' }, { label: '清除', className: 'fill danger', onClick: () => { state.calls = []; saveState(); renderView({ preserveScroll: true, animate: false }); showToast('通话记录已清除'); } }]
      }) },
      { label: '设置', onClick: () => navigate('settings') },
      { label: '刷新示例数据', onClick: () => { const seed = makeSeedState(); state.calls = seed.calls; saveState(); renderView({ preserveScroll: true, animate: false }); showToast('已恢复示例通话记录'); } }
    ]);
  }

  function showToolsMenu() {
    openMenu([
      { label: '推广', onClick: () => navigate('feature', { key: 'promo' }) },
      { label: '短链接', onClick: () => openLinkSheet() },
      { label: '活动', onClick: () => navigate('feature', { key: 'activity' }) },
      { label: '设置', onClick: () => navigate('settings') }
    ]);
  }

  function showChatMenu(chatId) {
    const chat = chatById(chatId);
    if (!chat) return;
    openMenu([
      { label: chat.inContacts ? '从联系人中移除' : '添加到联系人', onClick: () => toggleContact(chat.id) },
      { label: '搜索', onClick: () => openChatSearchSheet(chat.id) },
      { label: chat.reported ? '已举报' : '举报', onClick: () => openReportDialog(chat.id) },
      { label: '拉黑', danger: true, onClick: () => openBlockDialog(chat.id) },
      { label: chat.muted ? '取消静音通知' : '静音通知', onClick: () => toggleMute(chat.id) },
      { label: '新建群组', onClick: () => showToast('新建群组在完整版中提供') },
      { label: '更多', hint: '›', onClick: () => showToast('更多会话操作为原型占位') }
    ]);
  }

  function showContactMenu(chatId) {
    const chat = chatById(chatId);
    if (!chat) return;
    openMenu([
      { label: '分享名片', onClick: () => shareContact(chat.id) },
      { label: '搜索聊天内容', onClick: () => openChatSearchSheet(chat.id) },
      { label: chat.blocked ? '解除拉黑' : (chat.kind === 'business' ? '拉黑商家' : '拉黑'), danger: !chat.blocked, onClick: () => chat.blocked ? unblockChat(chat.id) : openBlockDialog(chat.id) },
      { label: chat.kind === 'business' ? '举报商家' : '举报', onClick: () => openReportDialog(chat.id) }
    ]);
  }

  function openBlockDialog(chatId) {
    const chat = chatById(chatId);
    if (!chat) return;
    openDialog({
      title: `拉黑 ${chat.name}？`,
      body: '拉黑后，你将不再收到对方的消息与来电。在此原型中，此操作只会修改本地的演示状态。',
      actions: [
        { label: '取消' },
        { label: '拉黑', className: 'fill danger', onClick: () => { chat.blocked = true; saveState(); renderView({ preserveScroll: true, animate: false }); showToast('已拉黑（演示）'); } }
      ]
    });
  }

  function openReportDialog(chatId) {
    const chat = chatById(chatId);
    if (!chat) return;
    openDialog({
      title: chat.kind === 'business' ? '举报此商家？' : '举报此会话？',
      body: '真实产品中，举报后会进入平台审核流程。原型只会标记这条本地演示会话，不会发送任何网络请求。',
      actions: [
        { label: '取消' },
        { label: '提交举报', className: 'fill', onClick: () => { chat.reported = true; saveState(); renderView({ preserveScroll: true, animate: false }); showToast('已提交举报（演示）'); } }
      ]
    });
  }

  function openRiskDialog() {
    openDialog({
      title: '这是风险演示，请不要点击陌生链接',
      body: '这是原型中用于演示的伪造消息。真实平台不会通过普通商家聊天，要求你在 24 小时内点外链验证账号；政府、银行或平台也不会索要验证码和密码。\n\n请使用应用内的「举报」和「拉黑」，或从官方入口检查账号安全。',
      actions: [{ label: '我明白了', className: 'fill' }]
    });
  }

  function toggleContact(chatId) {
    const chat = chatById(chatId);
    if (!chat) return;
    chat.inContacts = !chat.inContacts;
    saveState();
    renderView({ preserveScroll: true, animate: false });
    showToast(chat.inContacts ? '已添加到联系人（演示）' : '已从联系人中移除（演示）');
  }

  function toggleMute(chatId) {
    const chat = chatById(chatId);
    if (!chat) return;
    chat.muted = !chat.muted;
    saveState();
    renderView({ preserveScroll: true, animate: false });
    showToast(chat.muted ? '已静音通知' : '已取消静音');
  }

  function unblockChat(chatId) {
    const chat = chatById(chatId);
    if (!chat) return;
    chat.blocked = false;
    saveState();
    renderView({ preserveScroll: true, animate: false });
    showToast('已解除拉黑');
  }

  function shareContact(chatId) {
    const chat = chatById(chatId);
    if (!chat) return;
    const summary = `${chat.name}${chat.phone ? ' · ' + chat.phone : ''}（ChatDesk 原型演示）`;
    copyText(summary, '名片摘要已复制（演示）');
  }

  // ---------------------------------------------------------------------------------------------
  // Stories
  // ---------------------------------------------------------------------------------------------

  const STORY_SWATCHES = [
    ['mint', '青绿'], ['sunset', '晚霞'], ['forest', '森林'], ['ocean', '海洋'],
    ['lilac', '紫丁香'], ['sand', '暖沙'], ['night', '夜蓝']
  ];

  function statusComposerHTML() {
    return `<div class="form-field" style="margin-top:0"><label for="statusText">近况文字</label><textarea id="statusText" class="text-area" maxlength="80" placeholder="分享此刻的想法…">${esc(runtime.statusDraftText || '')}</textarea></div>
      <div class="form-field"><label>背景</label>
        <div class="status-swatches">
          ${STORY_SWATCHES.map(([key, label]) => `<button type="button" class="swatch story-bg-${key} ${runtime.statusDraftBg === key ? 'active' : ''}" data-action="pick-swatch" data-bg="${key}" aria-label="${label}背景" aria-pressed="${runtime.statusDraftBg === key}"></button>`).join('')}
        </div>
      </div>
      <div class="button-row" style="margin-top:16px"><button type="button" class="btn accent" data-action="publish-status">${icon('plus', 'sm')} 发布近况</button><button type="button" class="btn ghost" data-action="close-overlay">取消</button></div>`;
  }

  function clearStoryTimer() {
    if (runtime.storyTimer) { clearTimeout(runtime.storyTimer); runtime.storyTimer = null; }
  }

  function scheduleStoryAdvance() {
    clearStoryTimer();
    runtime.storyTimer = setTimeout(() => { nextStory(); }, 5000);
  }

  function openStory(index) {
    const status = state.statuses[index];
    if (!status) return;
    clearStoryTimer();
    if (!status.seen) { status.seen = true; saveState(); }
    runtime.story = { index };
    runtime.overlay = { kind: 'story' };
    renderOverlay();
    scheduleStoryAdvance();
  }

  function nextStory() {
    if (!runtime.overlay || runtime.overlay.kind !== 'story' || !runtime.story) return;
    const next = runtime.story.index + 1;
    if (next >= state.statuses.length) { closeStory(); return; }
    runtime.story.index = next;
    const status = state.statuses[next];
    if (status && !status.seen) { status.seen = true; saveState(); }
    renderOverlay();
    scheduleStoryAdvance();
  }

  function prevStory() {
    if (!runtime.overlay || runtime.overlay.kind !== 'story' || !runtime.story) return;
    if (runtime.story.index <= 0) { renderOverlay(); scheduleStoryAdvance(); return; }
    runtime.story.index -= 1;
    renderOverlay();
    scheduleStoryAdvance();
  }

  function closeStory() {
    clearStoryTimer();
    runtime.story = null;
    runtime.overlay = null;
    renderOverlay();
    if (currentEntry().name === 'updates') renderView({ preserveScroll: true, animate: false });
  }

  function storyViewerHTML() {
    if (!runtime.story || !state.statuses.length) return '';
    const idx = Math.max(0, Math.min(runtime.story.index, state.statuses.length - 1));
    const s = state.statuses[idx];
    const segments = state.statuses.map((_, i) => `<span class="story-seg ${i < idx ? 'done' : i === idx ? 'active' : ''}"><i></i></span>`).join('');
    return `<div class="story-viewer" role="dialog" aria-modal="true" aria-label="${esc(s.name)} 的近况">
      <div class="story-progress">${segments}</div>
      <div class="story-head">
        ${avatarHTML(s, 'sm')}
        <div class="grow"><div class="story-head-name">${esc(s.name)}</div><div class="story-head-time">${esc(s.time || '')}</div></div>
        <button type="button" class="icon-btn story-dismiss" data-action="story-close" aria-label="关闭近况">${icon('close')}</button>
      </div>
      <div class="story-body story-bg-${esc(s.bg || 'mint')}">
        <span class="story-deco a"></span><span class="story-deco b"></span><span class="story-deco c"></span>
        <div class="story-glyph">${esc(s.glyph || '✦')}</div>
        <div><div class="story-caption">${esc(s.caption || '')}</div><div class="story-owner">${esc(s.name)} · ${esc(s.time || '')}</div></div>
        <div class="story-nav"><button type="button" data-action="story-prev" aria-label="上一条"></button><button type="button" class="next" data-action="story-next" aria-label="下一条"></button></div>
      </div>
    </div>`;
  }

  // ---------------------------------------------------------------------------------------------
  // Simulated call overlay
  // ---------------------------------------------------------------------------------------------

  function callScreenHTML() {
    const call = runtime.call;
    if (!call) return '';
    const target = call.target || { name: '未知号码', avatar: 'blue', icon: 'person' };
    const stateText = call.connected ? `通话中 · ${formatDuration(call.elapsed)}` : '正在呼叫…';
    return `<div class="call-screen" role="dialog" aria-modal="true" aria-label="正在呼叫 ${esc(target.name)}">
      <div class="call-top"><span class="chip" style="background:rgba(255,255,255,.1);color:#f2f8f1">ChatDesk 语音通话 · 原型模拟</span></div>
      ${avatarHTML(target, '', `call-avatar ${call.connected ? '' : 'is-ringing'}`)}
      <div class="call-name">${esc(target.name)}</div>
      <div class="call-state" id="callStateText">${esc(stateText)}</div>
      <div class="call-controls">
        <button type="button" class="call-control ${call.muted ? 'active' : ''}" data-action="call-toggle-mute" aria-pressed="${!!call.muted}"><span class="circle">${icon(call.muted ? 'bell-off' : 'mic')}</span><span>${call.muted ? '已静音' : '静音'}</span></button>
        <button type="button" class="call-control ${call.speaker ? 'active' : ''}" data-action="call-toggle-speaker" aria-pressed="${!!call.speaker}"><span class="circle">${icon('speaker')}</span><span>扬声器</span></button>
        <button type="button" class="call-control" data-action="call-keypad"><span class="circle">${icon('keypad')}</span><span>数字键盘</span></button>
      </div>
      <button type="button" class="call-end" data-action="call-hangup" aria-label="挂断">${icon('call')}</button>
    </div>`;
  }

  function startCall(target) {
    closeOverlayIfOpen();
    if (!target) return;
    if (runtime.callTimers.connect) clearTimeout(runtime.callTimers.connect);
    if (runtime.callTimers.tick) clearInterval(runtime.callTimers.tick);
    runtime.callTimers = { connect: null, tick: null };
    runtime.call = {
      target: { ...target }, connected: false, elapsed: 0, muted: false, speaker: false
    };
    runtime.overlay = { kind: 'call' };
    renderOverlay();
    runtime.callTimers.connect = setTimeout(() => {
      if (!runtime.call || !runtime.overlay || runtime.overlay.kind !== 'call') return;
      runtime.call.connected = true;
      runtime.call.elapsed = 0;
      renderOverlay();
      runtime.callTimers.tick = setInterval(() => {
        if (!runtime.call) return;
        runtime.call.elapsed += 1;
        const stateNode = $('#callStateText');
        if (stateNode) stateNode.textContent = `通话中 · ${formatDuration(runtime.call.elapsed)}`;
      }, 1000);
    }, 1800);
  }

  function endCall() {
    if (runtime.callTimers.connect) clearTimeout(runtime.callTimers.connect);
    if (runtime.callTimers.tick) clearInterval(runtime.callTimers.tick);
    runtime.callTimers = { connect: null, tick: null };
    const call = runtime.call;
    runtime.call = null;
    runtime.overlay = null;
    renderOverlay();
    if (call) {
      const target = call.target || {};
      state.calls.unshift({
        id: uid('call'), chatId: target.id || '', title: target.name || '未知号码',
        phone: target.phone || '', dir: 'outgoing', time: '刚刚'
      });
      saveState();
      if (currentEntry().name === 'calls') renderView({ preserveScroll: true, animate: false });
      showToast(call.connected ? `通话已结束 · ${formatDuration(call.elapsed)}` : '已取消呼叫');
    }
  }

  // ---------------------------------------------------------------------------------------------
  // Sheets: pickers, search, attachments, dialer, status composer, profile
  // ---------------------------------------------------------------------------------------------

  function openNewChatSheet() {
    const contacts = state.chats.filter((c) => c.kind !== 'community');
    openSheet({
      title: '新建会话',
      html: `<div style="margin-bottom:10px">
          <button type="button" class="settings-row" style="padding-left:4px;padding-right:4px" data-action="toast" data-message="新建群组在完整版中提供"><span class="settings-icon">${icon('users')}</span><span class="row-main"><span class="row-title">新建群组</span><span class="row-sub">邀请联系人加入群聊</span></span><span class="chev">${icon('chevron')}</span></button>
          <button type="button" class="settings-row" style="padding-left:4px;padding-right:4px" data-action="toast" data-message="创建群发在完整版中提供"><span class="settings-icon">${icon('megaphone')}</span><span class="row-main"><span class="row-title">创建新群发</span><span class="row-sub">向多个联系人发送相同内容</span></span><span class="chev">${icon('chevron')}</span></button>
          <button type="button" class="settings-row" style="padding-left:4px;padding-right:4px" data-action="toast" data-message="社群创建在完整版中提供"><span class="settings-icon">${icon('globe')}</span><span class="row-main"><span class="row-title">创建社群</span><span class="row-sub">把相关群组聚集在一起</span></span><span class="chev">${icon('chevron')}</span></button>
        </div>
        <div class="mini-divider"></div>
        <div class="recent-label">选择联系人开始聊天</div>
        ${contacts.map((c) => `<button type="button" class="list-row" style="padding-left:4px;padding-right:4px" data-action="pick-contact" data-id="${esc(c.id)}">${avatarHTML(c, 'sm')}<span class="row-main"><span class="row-title">${esc(c.name)}</span><span class="row-sub"><span class="row-snippet">${c.kind === 'business' ? '商业账户' : c.kind === 'group' ? '群组' : '联系人'}</span></span></span>${icon('chevron', 'xs')}</button>`).join('')}`
    });
  }

  function openContactPickerForCall() {
    const contacts = state.chats.filter((c) => c.kind === 'contact' || c.kind === 'business');
    openSheet({
      title: '发起新通话',
      subtitle: '选择一位联系人或商家',
      html: contacts.map((c) => `<button type="button" class="list-row" style="padding-left:4px;padding-right:4px" data-action="start-call" data-id="${esc(c.id)}">${avatarHTML(c, 'sm')}<span class="row-main"><span class="row-title">${esc(c.name)}</span><span class="row-sub"><span class="row-snippet">${esc(c.phone || '商业账户')}</span></span></span><span class="icon-btn tiny" aria-hidden="true">${icon('call', 'sm')}</span></button>`).join('')
        || emptyState('person', '没有可呼叫的联系人', '先添加一个联系人。')
    });
  }

  function openScheduleSheet() {
    openSheet({
      title: '定时通话',
      subtitle: '提前安排一次语音或视频通话',
      html: `<div class="callout accent">${icon('calendar')}<span>原型只演示界面：定时通话不会真的创建提醒。</span></div>
        <div class="info-card" style="margin-top:12px">
          <div class="info-row"><span class="info-icon">${icon('calendar')}</span><span class="grow"><div class="row-title">今天 18:00</div><div class="row-sub">Nora Lin · 每周五提醒</div></span><span class="chip green">示例</span></div>
          <div class="info-row"><span class="info-icon">${icon('calendar')}</span><span class="grow"><div class="row-title">明天 10:30</div><div class="row-sub">Ctomall 团队 · 一对一同步</div></span><span class="chip">示例</span></div>
        </div>
        <button type="button" class="btn soft block" style="margin-top:12px" data-action="toast" data-message="新建定时通话在完整版中提供">${icon('plus', 'sm')} 新建定时通话</button>`
    });
  }

  function openFavoritesSheet() {
    const favorites = state.chats.filter((c) => state.settings.favorites.includes(c.id));
    openSheet({
      title: '特别关注',
      subtitle: '这些人来电时会全屏提醒（原型演示）',
      html: favorites.length ? favorites.map((c) => `<div class="list-row" style="padding-left:4px;padding-right:4px">${avatarHTML(c, 'sm')}<span class="row-main"><span class="row-title">${esc(c.name)}</span><span class="row-sub"><span class="row-snippet">${esc(c.phone || '联系人')}</span></span></span><button type="button" class="icon-btn tiny" data-action="start-call" data-id="${esc(c.id)}" aria-label="呼叫 ${esc(c.name)}">${icon('call', 'sm')}</button></div>`).join('') : emptyState('heart', '还没有特别关注的人', '可在这里查看你标记的重要联系人。')
    });
  }

  function openDialerSheet() {
    runtime.dialerInput = '';
    const keys = [['1', ''], ['2', 'ABC'], ['3', 'DEF'], ['4', 'GHI'], ['5', 'JKL'], ['6', 'MNO'], ['7', 'PQRS'], ['8', 'TUV'], ['9', 'WXYZ'], ['*', ''], ['0', '+'], ['#', '']];
    openSheet({
      title: '数字键盘',
      html: `<div class="dialer-display" id="dialerDisplay">输入号码</div>
        <div class="dialer-grid">${keys.map(([key, letters]) => `<button type="button" class="dialer-key" data-action="dialer-key" data-key="${key}"><span class="dialer-digit">${key}</span><span class="dialer-letters">${letters || '&nbsp;'}</span></button>`).join('')}</div>
        <div class="button-row" style="justify-content:center;margin-top:10px">
          <button type="button" class="btn soft" data-action="dialer-delete" aria-label="删除一位">${icon('back', 'sm')} 删除</button>
          <button type="button" class="btn accent" id="dialerCallBtn" data-action="dialer-call" disabled>${icon('call', 'sm')} 呼叫</button>
        </div>`
    });
  }

  function callSearchResultsHTML(query) {
    const q = String(query || '').trim().toLowerCase();
    const matches = state.calls.filter((c) => {
      const chat = chatById(c.chatId);
      const hay = `${chat ? chat.name : ''} ${chat ? chat.phone || '' : ''} ${c.title || ''} ${c.phone || ''}`.toLowerCase();
      return !q || hay.includes(q);
    });
    if (!matches.length) return emptyState('search', '没有匹配的通话', '换一个姓名或号码关键词试试。');
    return matches.map((c) => {
      const chat = chatById(c.chatId);
      const title = chat ? chat.name : (c.title || c.phone || '未知号码');
      return `<button type="button" class="list-row" style="padding-left:4px;padding-right:4px" data-action="open-contact" data-id="${esc(c.chatId || '')}" data-title="${esc(title)}">${callAvatar(c)}<span class="row-main"><span class="row-title">${esc(title)}</span><span class="row-sub"><span class="row-snippet">${esc(callTimeAndDir(c))}</span></span></span>${icon('chevron', 'xs')}</button>`;
    }).join('');
  }

  function callTimeAndDir(c) {
    const dir = c.dir === 'missed' ? '未接来电' : c.dir === 'incoming' ? '来电' : '去电';
    return `${dir} · ${c.time || ''}`;
  }

  function openCallSearchSheet() {
    openSheet({
      title: '搜索通话',
      html: `<div class="form-field" style="margin-top:0"><label for="callSearchInput">姓名或号码</label><input id="callSearchInput" class="text-input" type="search" placeholder="输入关键词…" autocomplete="off"></div><div id="callSearchResults" style="margin-top:10px">${callSearchResultsHTML('')}</div>`,
      focusId: 'callSearchInput'
    });
  }

  function settingsSearchResultsHTML(query) {
    const q = String(query || '').trim().toLowerCase();
    const items = SETTINGS_ITEMS.filter((i) => !q || `${i.title} ${i.sub}`.toLowerCase().includes(q));
    if (!items.length) return emptyState('search', '没有匹配的设置项', '试试“隐私”“通知”“更新”等关键词。');
    return items.map((item) => `<button type="button" class="settings-row" style="padding-left:4px;padding-right:4px" data-action="open-setting" data-key="${item.key}"><span class="settings-icon">${icon(item.icon)}</span><span class="row-main"><span class="row-title">${esc(item.title)}</span><span class="row-sub">${esc(item.sub)}</span></span><span class="chev">${icon('chevron', 'xs')}</span></button>`).join('');
  }

  function openSettingsSearchSheet() {
    openSheet({
      title: '搜索设置',
      html: `<div class="form-field" style="margin-top:0"><label for="settingsSearchInput">设置项</label><input id="settingsSearchInput" class="text-input" type="search" placeholder="例如：隐私、通知、更新" autocomplete="off"></div><div id="settingsSearchResults" style="margin-top:10px">${settingsSearchResultsHTML('')}</div>`,
      focusId: 'settingsSearchInput'
    });
  }

  function openLinkSheet() {
    const url = `https://github.com/${APP_INFO.otaOwner}/${APP_INFO.otaRepo}/releases`;
    openSheet({
      title: '短链接',
      subtitle: '把这个公开链接发给顾客或团队成员',
      html: `<div class="link-box">${esc(url)}</div><div class="button-row" style="margin-top:12px"><button type="button" class="btn accent" data-action="copy-link">${icon('copy', 'sm')} 复制链接</button><button type="button" class="btn ghost" data-action="open-releases-page">打开链接</button></div>`,
      copyText: url
    });
  }

  function profileSheetHTML() {
    return `<div class="info-card center" style="background:var(--bg-soft);border-color:transparent">
        <span class="avatar own" style="width:76px;height:76px;font-size:34px">C</span>
        <h2 style="margin-top:10px">Ctomall</h2><p>@ctomall1 · 商业账户 · 演示资料</p>
      </div>
      <p class="section-caption" style="padding:12px 2px 0">这是原型中的本地资料，不会同步到任何服务。可在“在线更新”里体验从 GitHub Releases 获取新版本。</p>`;
  }

  function qrMockHTML() {
    const isFinder = (x, y, ox, oy) => {
      if (x < ox || x > ox + 4 || y < oy || y > oy + 4) return false;
      const dx = x - ox, dy = y - oy;
      const border = dx === 0 || dx === 4 || dy === 0 || dy === 4;
      const center = dx >= 1 && dx <= 3 && dy >= 1 && dy <= 3;
      return border || center;
    };
    const reserved = (x, y) => {
      return (x < 5 && y < 5) || (x > 9 && y < 5) || (x < 5 && y > 9);
    };
    let cells = '';
    for (let y = 0; y < 15; y++) {
      for (let x = 0; x < 15; x++) {
        let on = isFinder(x, y, 0, 0) || isFinder(x, y, 10, 0) || isFinder(x, y, 0, 10);
        if (!reserved(x, y)) on = ((x * 7 + y * 11 + (x * y) % 5) % 3) === 0;
        cells += `<span class="${on ? 'on' : ''}"></span>`;
      }
    }
    return `<div class="qr-mock" aria-label="演示二维码">${cells}</div>`;
  }

  function openProfileQRSheet() {
    openSheet({
      title: '二维码名片',
      subtitle: '扫码即可开始对话（原型占位图形，不可扫描）',
      html: `<div style="display:flex;flex-direction:column;align-items:center"><span class="avatar own" style="width:54px;height:54px;font-size:25px">C</span><div class="profile-name" style="margin-top:8px;font-size:21px">Ctomall</div><div class="profile-handle">@ctomall1</div>${qrMockHTML()}<div class="chip">不可扫描的演示图形</div></div>`
    });
  }

  function openQuickReplySheet(chatId) {
    openSheet({
      title: '快速回复',
      subtitle: '点选一条，内容会填入输入框，确认后再发送',
      html: state.settings.quickReplies.map((reply, i) => `<button type="button" class="quick-reply-row" data-action="pick-quick-reply" data-index="${i}"><span>${esc(reply)}</span><small>点击使用</small></button>`).join('')
        || emptyState('bolt', '还没有快速回复', '在 工具 → 快速回复 中添加。')
    });
  }

  function openAttachSheet(chatId) {
    const items = [
      ['doc', '文档', 'doc', 'purple'], ['camera', '相机', 'camera', 'pink'], ['photo', '相册', 'photo', 'blue'], ['catalog', '目录', 'catalog', 'ink'],
      ['quick', '快速回复', 'bolt', 'gold'], ['location', '位置', 'pin', 'green'], ['contact', '联系人', 'person', 'cobalt'], ['poll', '投票', 'poll', 'orange']
    ];
    const recent = ['g1', 'g2', 'g3', 'g4'];
    openSheet({
      title: '发送',
      html: `<div class="attach-grid">${items.map(([kind, label, iconName, color]) => `<button type="button" class="attach-item" data-action="attach-kind" data-kind="${kind}" data-id="${esc(chatId)}"><span class="attach-circle ${color}">${icon(iconName)}</span><span>${esc(label)}</span></button>`).join('')}</div>
        <div class="recent-label">最近项目</div>
        <div class="recent-strip">${recent.map((g) => `<button type="button" class="recent-thumb" data-action="send-photo" data-variant="${g}" data-id="${esc(chatId)}" aria-label="发送示例图片"><span class="image-photo ${g}">${icon('image')}</span></button>`).join('')}</div>`
    });
  }

  function openPhotoPickerSheet(chatId) {
    openSheet({
      title: '相册',
      subtitle: '原型使用渐变色模拟照片，不会读取真实相册',
      html: `<div class="photo-grid">${['g1', 'g2', 'g3', 'g4'].map((g) => `<button type="button" class="photo-choice" data-action="send-photo" data-variant="${g}" data-id="${esc(chatId)}" aria-label="选择示例图片"><span class="image-photo ${g}">${icon('image')}</span></button>`).join('')}</div>`
    });
  }

  function openEmojiSheet(chatId) {
    const emoji = ['😀', '😂', '🥰', '😊', '👍', '🙏', '🎉', '❤️', '🔥', '✨', '😍', '🤝', '👏', '🌿', '☀️', '📦', '🛍️', '📍', '💬', '👌', '😉', '🤔', '😅', '🥳', '🌙', '🍃', '💫', '🫶'];
    openSheet({
      title: '表情',
      html: `<div class="emoji-grid">${emoji.map((e) => `<button type="button" class="emoji-button" data-action="insert-emoji" data-emoji="${e}" aria-label="${e}">${e}</button>`).join('')}</div>`
    });
  }

  function openChatSearchSheet(chatId) {
    const chat = chatById(chatId);
    if (!chat) return;
    runtime.inChatSearchTarget = chatId;
    openSheet({
      title: '搜索聊天',
      subtitle: `在 ${chat.name} 中查找`,
      html: `<div class="form-field" style="margin-top:0"><label for="inChatSearchInput">消息关键词</label><input id="inChatSearchInput" class="text-input" type="search" placeholder="输入关键词…" autocomplete="off"></div><div id="inChatSearchResults">${inChatSearchResultsHTML(chatId, '')}</div>`,
      focusId: 'inChatSearchInput'
    });
  }

  function inChatSearchResultsHTML(chatId, query) {
    const q = String(query || '').trim().toLowerCase();
    if (!q) return `<div class="section-caption" style="padding:14px 2px">输入关键词，查找这个会话里的消息。</div>`;
    const matches = (state.messages[chatId] || []).filter((m) => (m.text || m.title || '').toLowerCase().includes(q));
    if (!matches.length) return emptyState('search', '没有找到消息', '换一个关键词试试。');
    return matches.slice(0, 12).map((m) => `<button type="button" class="quick-reply-row" data-action="jump-message" data-msg="${esc(m.id)}"><span>${esc(m.text || m.title || '')}</span><small>${m.from === 'me' ? '你' : '对方'} · ${esc(m.time || '')}</small></button>`).join('');
  }

  // ---------------------------------------------------------------------------------------------
  // Small behavior helpers
  // ---------------------------------------------------------------------------------------------

  function handleAttach(kind, chatId) {
    const chat = chatById(chatId);
    if (!chat) return;
    if (kind === 'quick') { openQuickReplySheet(chatId); return; }
    if (kind === 'photo') { openPhotoPickerSheet(chatId); return; }
    if (kind === 'location') {
      closeOverlay();
      addMessage(chatId, {
        id: uid('m'), from: 'me', type: 'location', title: 'Ctomall 体验中心',
        subtitle: '上海市徐汇区 · 原型位置示例', time: nowTime(), status: 'sent'
      });
      showToast('已发送示例位置');
      return;
    }
    const labels = { doc: '文档选择器', camera: '相机', catalog: '目录卡片', contact: '联系人名片', poll: '投票创建器' };
    showToast(`${labels[kind] || '该附件'}在原型中未接入`);
  }

  function useQuickReply(index) {
    const reply = state.settings.quickReplies[Number(index)];
    if (reply == null) return;
    closeOverlay();
    const input = $('#messageInput');
    if (!input) return;
    input.value = reply;
    input.focus();
    autoResizeInput();
    try { input.setSelectionRange(reply.length, reply.length); } catch (e) { /* noop */ }
  }

  function insertEmoji(emoji) {
    const input = $('#messageInput');
    if (!input) return;
    const start = typeof input.selectionStart === 'number' ? input.selectionStart : input.value.length;
    const end = typeof input.selectionEnd === 'number' ? input.selectionEnd : start;
    input.value = input.value.slice(0, start) + emoji + input.value.slice(end);
    closeOverlay();
    input.focus();
    const pos = start + emoji.length;
    try { input.setSelectionRange(pos, pos); } catch (e) { /* noop */ }
    autoResizeInput();
  }

  function jumpToMessage(msgId) {
    const targetChatId = runtime.inChatSearchTarget;
    closeOverlay();
    const reveal = () => {
      const row = document.querySelector(`#messages [data-msg-id="${msgId}"]`);
      if (!row) return;
      if (typeof row.scrollIntoView === 'function') row.scrollIntoView({ block: 'center', behavior: 'smooth' });
      row.classList.add('msg-highlight');
      setTimeout(() => row.classList.remove('msg-highlight'), 1500);
    };
    if (targetChatId && (currentEntry().name !== 'chat' || currentEntry().params.id !== targetChatId)) {
      navigate('chat', { id: targetChatId });
      setTimeout(reveal, 300);
    } else {
      setTimeout(reveal, 130);
    }
  }

  function openSetting(key) {
    if (runtime.overlay) closeOverlay();
    if (key === 'update') { navigate('update'); return; }
    if (key === 'about') { navigate('about'); return; }
    navigate('settings-detail', { key });
  }

  function switchTab(tab) {
    if (!TABS.includes(tab)) return;
    closeOverlayIfOpen();
    runtime.chatSearch = '';
    runtime.viewStack = [{ name: tab, params: {} }];
    renderView();
  }

  function navigate(name, params = {}) {
    if (runtime.overlay) closeOverlay();
    runtime.viewStack.push({ name, params });
    renderView();
    if (name === 'update') setTimeout(maybeCheckOnUpdatePage, 90);
  }

  function goBack() {
    if (runtime.overlay) { closeOverlay(); return; }
    if (runtime.viewStack.length > 1) {
      runtime.viewStack.pop();
      renderView();
    }
  }

  function maybeCheckOnUpdatePage() {
    if (currentEntry().name !== 'update') return;
    const s = runtime.update;
    if (!runtime.everChecked || s.state === 'idle') {
      runtime.everChecked = true;
      nativeBridge.checkForUpdate(true);
      return;
    }
    if (s.state === 'up_to_date' && Date.now() - (s.checkedAt || 0) > 5 * 60 * 1000) {
      runtime.everChecked = true;
      nativeBridge.checkForUpdate(true);
    }
  }

  function checkUpdateNow() {
    const busy = ['checking', 'downloading', 'verifying', 'installing', 'needs_permission'];
    if (busy.includes(runtime.update.state)) return;
    runtime.everChecked = true;
    nativeBridge.checkForUpdate(true);
  }

  function setTheme(value, origin = null) {
    if (!['light', 'dark', 'system'].includes(value)) return;
    state.settings.theme = value;
    saveState();
    applyTheme();
    playThemeSweep(origin);
    closeOverlayIfOpen();
    renderView({ preserveScroll: true, animate: false });
    showToast(value === 'light' ? '已切换为浅色主题' : value === 'dark' ? '已切换为深色主题' : '主题将跟随系统');
  }

  function resetDemoData() {
    try { localStorage.removeItem(STORAGE_KEY); } catch (e) { /* noop */ }
    state = makeSeedState();
    runtime.viewStack = [{ name: 'chats', params: {} }];
    runtime.chatSearch = '';
    runtime.dialerInput = '';
    runtime.statusDraftBg = 'mint';
    runtime.statusDraftText = '';
    applyTheme();
    renderView();
    showToast('演示数据已重置');
  }

  async function copyText(text, successMessage = '已复制') {
    if (!text) return;
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
      } else {
        const helper = document.createElement('textarea');
        helper.value = text;
        helper.setAttribute('readonly', '');
        helper.style.position = 'fixed';
        helper.style.left = '-9999px';
        helper.style.top = '0';
        document.body.appendChild(helper);
        helper.select();
        const ok = document.execCommand && document.execCommand('copy');
        helper.remove();
        if (!ok) throw new Error('copy unavailable');
      }
      showToast(successMessage);
    } catch (e) {
      showToast('复制失败，请长按文字手动复制');
    }
  }

  function applyUpdate(raw) {
    let data = raw;
    if (typeof raw === 'string') {
      try { data = JSON.parse(raw); } catch (e) { return; }
    }
    if (!data || typeof data !== 'object' || (data.type && data.type !== 'update')) return;
    const previous = runtime.update || {};
    const snap = normalizeUpdate(data);
    runtime.update = snap;
    if (snap.currentVersionName) APP_INFO.versionName = snap.currentVersionName;
    if (snap.currentVersionCode) APP_INFO.versionCode = snap.currentVersionCode;
    const prevCode = previous.latest ? Number(previous.latest.versionCode) || 0 : 0;
    const nextCode = snap.latest ? Number(snap.latest.versionCode) || 0 : 0;
    const changedMeaningfully = previous.state !== snap.state || prevCode !== nextCode;
    const entry = currentEntry();
    if (entry.name === 'update') {
      refreshUpdateUI();
    } else if ((entry.name === 'tools' || entry.name === 'settings') && changedMeaningfully) {
      renderView({ preserveScroll: true, animate: false });
    }
    renderTabBar();
  }

  // ---------------------------------------------------------------------------------------------
  // View registry and rendering
  // ---------------------------------------------------------------------------------------------

  const VIEW_BUILDERS = {
    chats: chatsView,
    calls: callsView,
    updates: updatesView,
    tools: toolsView,
    settings: settingsView,
    'settings-detail': settingsDetailView,
    feature: featureView,
    chat: chatView,
    contact: contactView,
    update: updateView,
    about: aboutView
  };

  function renderView(options = {}) {
    const entry = currentEntry();
    const previousScrollNode = $('#view .scroll');
    const previousScrollTop = previousScrollNode ? previousScrollNode.scrollTop : 0;
    const builder = VIEW_BUILDERS[entry.name] || chatsView;
    const html = builder(entry.params || {});
    const outlet = $('#view');
    outlet.innerHTML = html;
    if (options.animate === false) {
      const screen = $('.screen', outlet);
      if (screen) screen.classList.remove('screen-enter');
    }
    renderTabBar();
    if (options.preserveScroll) {
      const scrollNode = $('#view .scroll');
      if (scrollNode) scrollNode.scrollTop = previousScrollTop;
    }
    if (entry.name === 'chat') {
      autoResizeInput();
      scrollMessagesToBottom(false);
    }
  }

  // ---------------------------------------------------------------------------------------------
  // Actions
  // ---------------------------------------------------------------------------------------------

  const actions = {
    'switch-tab': (el) => switchTab(el.dataset.tab),
    'back': () => goBack(),
    'close-overlay': () => closeOverlay(),
    'overlay-item': (el) => {
      const overlay = runtime.overlay;
      if (!overlay) return;
      const list = overlay.actions || overlay.items || [];
      const item = list[Number(el.dataset.index)];
      if (!item) return;
      if (!item.keepOpen) closeOverlay();
      if (typeof item.onClick === 'function') item.onClick();
    },
    'toast': (el) => showToast(el.dataset.message || '原型演示'),
    'open-menu': (el) => {
      const kind = el.dataset.menu;
      if (kind === 'chat-list') showChatListMenu();
      else if (kind === 'calls') showCallsMenu();
      else if (kind === 'tools') showToolsMenu();
      else if (kind === 'chat') showChatMenu(el.dataset.id);
      else if (kind === 'contact') showContactMenu(el.dataset.id);
    },
    'open-chat': (el) => {
      const chat = chatById(el.dataset.id);
      if (!chat) return;
      if (chat.unread) { chat.unread = 0; saveState(); }
      runtime.chatSearch = '';
      navigate('chat', { id: chat.id });
    },
    'open-contact': (el) => {
      const chat = chatById(el.dataset.id);
      if (!chat) { showToast('该号码尚未保存为联系人'); return; }
      navigate('contact', { id: chat.id });
    },
    'open-settings': () => navigate('settings'),
    'open-update': () => navigate('update'),
    'open-about': () => navigate('about'),
    'open-setting': (el) => openSetting(el.dataset.key),
    'open-feature': (el) => navigate('feature', { key: el.dataset.key }),
    'new-chat': () => openNewChatSheet(),
    'new-call': () => openContactPickerForCall(),
    'pick-contact': (el) => {
      const chat = chatById(el.dataset.id);
      if (!chat) return;
      closeOverlay();
      if (chat.unread) { chat.unread = 0; saveState(); }
      navigate('chat', { id: chat.id });
    },
    'new-group': () => { closeOverlay(); showToast('新建群组在完整版中提供'); },
    'open-archive': () => showToast('已归档会话为空'),
    'call-quick': (el) => {
      const kind = el.dataset.kind;
      if (kind === 'call') openContactPickerForCall();
      else if (kind === 'schedule') openScheduleSheet();
      else if (kind === 'dialpad') openDialerSheet();
      else if (kind === 'favorite') openFavoritesSheet();
    },
    'open-call-search': () => openCallSearchSheet(),
    'start-call': (el) => {
      const chat = chatById(el.dataset.id);
      const target = chat || { name: el.dataset.name || '未知号码', phone: el.dataset.phone || '', avatar: 'blue', icon: 'person', kind: 'unknown' };
      startCall(target);
    },
    'call-hangup': () => endCall(),
    'call-toggle-mute': () => { if (runtime.call) { runtime.call.muted = !runtime.call.muted; renderOverlay(); } },
    'call-toggle-speaker': () => { if (runtime.call) { runtime.call.speaker = !runtime.call.speaker; renderOverlay(); } },
    'call-keypad': () => showToast('通话中数字键盘为原型占位'),
    'dialer-key': (el) => {
      runtime.dialerInput = (runtime.dialerInput + el.dataset.key).slice(0, 22);
      updateDialerDisplay();
    },
    'dialer-delete': () => {
      runtime.dialerInput = runtime.dialerInput.slice(0, -1);
      updateDialerDisplay();
    },
    'dialer-call': () => {
      const number = runtime.dialerInput.trim();
      if (!number) return;
      startCall({ name: number, phone: number, avatar: 'blue', icon: 'person', kind: 'unknown' });
    },
    'compose-status': () => {
      runtime.statusDraftBg = runtime.statusDraftBg || 'mint';
      openSheet({ title: '发布近况', subtitle: '仅保存在本机 · 不会上传到服务器', html: statusComposerHTML() });
    },
    'pick-swatch': (el) => {
      runtime.statusDraftBg = el.dataset.bg || 'mint';
      $$('.swatch').forEach((node) => {
        const active = node.dataset.bg === runtime.statusDraftBg;
        node.classList.toggle('active', active);
        node.setAttribute('aria-pressed', active ? 'true' : 'false');
      });
    },
    'publish-status': () => {
      const field = $('#statusText');
      const text = field ? field.value.trim() : '';
      if (!text) { showToast('先写点近况文字'); return; }
      state.statuses.unshift({
        id: uid('status'), name: '我的近况', avatar: 'ink', initials: 'C', time: '刚刚',
        bg: runtime.statusDraftBg || 'mint', glyph: text.slice(0, 2), caption: text, seen: false, own: true
      });
      runtime.statusDraftText = '';
      saveState();
      closeOverlay();
      if (currentEntry().name === 'updates') renderView({ preserveScroll: true, animate: false });
      openStory(0);
      showToast('近况已发布到本机');
    },
    'open-story': (el) => openStory(Number(el.dataset.index)),
    'story-prev': () => prevStory(),
    'story-next': () => nextStory(),
    'story-close': () => closeStory(),
    'open-attach': (el) => openAttachSheet(el.dataset.id),
    'attach-kind': (el) => handleAttach(el.dataset.kind, el.dataset.id),
    'pick-quick-reply': (el) => useQuickReply(el.dataset.index),
    'send-photo': (el) => {
      const chatId = el.dataset.id;
      if (!chatId) return;
      closeOverlay();
      addMessage(chatId, {
        id: uid('m'), from: 'me', type: 'image', variant: el.dataset.variant || 'g1',
        text: '示例图片', time: nowTime(), status: 'sent'
      });
    },
    'open-emoji': (el) => openEmojiSheet(el.dataset.id),
    'insert-emoji': (el) => insertEmoji(el.dataset.emoji || '😊'),
    'voice-note': () => showToast('语音消息在原型中未启用，可直接输入文字'),
    'risk-link': () => openRiskDialog(),
    'report-chat': (el) => openReportDialog(el.dataset.id),
    'block-chat': (el) => openBlockDialog(el.dataset.id),
    'unblock-chat': (el) => unblockChat(el.dataset.id),
    'toggle-contact': (el) => toggleContact(el.dataset.id),
    'toggle-mute': (el) => toggleMute(el.dataset.id),
    'toggle-chat-lock': (el) => {
      const chat = chatById(el.dataset.id);
      if (!chat) return;
      chat.locked = !chat.locked;
      saveState();
      renderView({ preserveScroll: true, animate: false });
      showToast(chat.locked ? '聊天已锁定（演示）' : '已取消聊天锁定');
    },
    'share-contact': (el) => shareContact(el.dataset.id),
    'search-chat-messages': (el) => openChatSearchSheet(el.dataset.id),
    'jump-message': (el) => jumpToMessage(el.dataset.msg),
    'toggle-setting': (el) => {
      const path = el.dataset.setting;
      if (!path) return;
      setNestedSetting(path, !getNestedSetting(path));
      saveState();
      renderView({ preserveScroll: true, animate: false });
    },
    'set-theme': (el, event) => setTheme(el.dataset.value, { x: event.clientX, y: event.clientY }),
    'save-greeting': () => {
      const field = $('#greetingText');
      if (!field) return;
      const text = field.value.trim();
      if (!text) { showToast('问候消息不能为空'); return; }
      state.settings.greeting.text = text;
      saveState();
      showToast('问候消息已保存到本机');
    },
    'save-away': () => {
      const field = $('#awayText');
      if (!field) return;
      const text = field.value.trim();
      if (!text) { showToast('离开消息不能为空'); return; }
      state.settings.away.text = text;
      saveState();
      showToast('离开消息已保存到本机');
    },
    'add-quick-reply': () => {
      const field = $('#newQuickReply');
      if (!field) return;
      const text = field.value.trim();
      if (!text) { showToast('请输入快速回复内容'); return; }
      state.settings.quickReplies.push(text);
      saveState();
      renderView({ preserveScroll: true, animate: false });
      showToast('快速回复已添加');
    },
    'delete-quick-reply': (el) => {
      const index = Number(el.dataset.index);
      if (!Number.isInteger(index)) return;
      state.settings.quickReplies.splice(index, 1);
      saveState();
      renderView({ preserveScroll: true, animate: false });
      showToast('快速回复已删除');
    },
    'metric-info': () => openDialog({
      title: '关于这组数据', body: '这是原型中的演示数据。“— —”表示暂无数据，而不是数值 0；它也不代表真实业务指标。',
      actions: [{ label: '知道了', className: 'fill' }]
    }),
    'open-settings-search': () => openSettingsSearchSheet(),
    'open-profile': () => openSheet({ title: '个人资料', html: profileSheetHTML() }),
    'open-qr': () => openProfileQRSheet(),
    'open-profile-plus': () => actions['compose-status'](),
    'check-update': () => checkUpdateNow(),
    'download-update': () => nativeBridge.downloadUpdate(),
    'cancel-download': () => nativeBridge.cancelDownload(),
    'install-update': () => nativeBridge.installUpdate(),
    'open-releases-page': () => { closeOverlayIfOpen(); nativeBridge.openReleasesPage(); },
    'open-latest-release': () => { closeOverlayIfOpen(); nativeBridge.openLatestReleasePage(); },
    'open-repo': () => { closeOverlayIfOpen(); nativeBridge.openRepositoryPage(); },
    'copy-link': () => copyText((runtime.overlay && runtime.overlay.copyText) || '', '链接已复制'),
    'copy-repo': () => copyText(`https://github.com/${APP_INFO.otaOwner}/${APP_INFO.otaRepo}`, '仓库链接已复制'),
    'clear-demo-data': () => openDialog({
      title: '清除演示数据并重置？',
      body: '聊天、近况、通话记录和设置将恢复到初始示例，主题回到浅色。已经下载的更新安装包缓存不受影响。',
      actions: [{ label: '取消' }, { label: '清除并重置', className: 'fill danger', onClick: resetDemoData }]
    })
  };

  function updateDialerDisplay() {
    const display = $('#dialerDisplay');
    const button = $('#dialerCallBtn');
    if (display) {
      display.textContent = runtime.dialerInput || '输入号码';
      display.classList.toggle('has-input', !!runtime.dialerInput);
    }
    if (button) button.disabled = !runtime.dialerInput;
  }

  // ---------------------------------------------------------------------------------------------
  // Global interaction effects (pointer ripple, theme sweep, reduced-motion guard)
  // ---------------------------------------------------------------------------------------------

  function motionAllowed() {
    return !(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  const FX_RIPPLE_HOST_SELECTOR = [
    '.nav-pill', '.icon-btn', '.fab', '.btn', '.composer-icon', '.composer-round',
    '.round-action .circle', '.quick-circle', '.quick-action', '.attach-circle', '.attach-item',
    '.emoji-button', '.dialer-key', '.theme-option', '.photo-choice', '.recent-thumb',
    '.menu-item', '.list-row', '.settings-row', '.contact-row', '.quick-reply-row',
    '.chat-peer', '.my-status', '.status-card', '.update-banner', '.tools-update',
    '.tools-account-link', '.text-btn', '.call-end', '.call-control .circle', '.swatch'
  ].join(', ');

  function spawnRipple(host, clientX, clientY) {
    if (!host || !motionAllowed()) return;
    if (host.disabled || host.getAttribute('aria-disabled') === 'true') return;
    const rect = host.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    host.classList.add('fx-ripple-host');
    const size = Math.ceil(Math.max(rect.width, rect.height) * 2.05);
    const ripple = document.createElement('span');
    ripple.className = 'fx-ripple';
    ripple.setAttribute('aria-hidden', 'true');
    ripple.style.width = size + 'px';
    ripple.style.height = size + 'px';
    ripple.style.left = Math.round(clientX - rect.left) + 'px';
    ripple.style.top = Math.round(clientY - rect.top) + 'px';
    host.appendChild(ripple);
    const cleanup = () => ripple.remove();
    ripple.addEventListener('animationend', cleanup, { once: true });
    setTimeout(cleanup, 720);
  }

  function handleFxPointerDown(event) {
    if (!motionAllowed()) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    if (event.isPrimary === false) return;
    const target = event.target && typeof event.target.closest === 'function'
      ? event.target.closest(FX_RIPPLE_HOST_SELECTOR) : null;
    if (!target) return;
    spawnRipple(target, event.clientX, event.clientY);
  }

  function playThemeSweep(origin) {
    if (!motionAllowed()) return;
    const app = $('#app');
    if (!app) return;
    const hasOrigin = origin && Number.isFinite(origin.x) && Number.isFinite(origin.y) && (origin.x || origin.y);
    const x = hasOrigin ? origin.x : window.innerWidth / 2;
    const y = hasOrigin ? origin.y : window.innerHeight / 2;
    const sweep = document.createElement('span');
    sweep.className = 'fx-theme-sweep';
    sweep.setAttribute('aria-hidden', 'true');
    sweep.style.setProperty('--fx-theme-x', Math.round(x) + 'px');
    sweep.style.setProperty('--fx-theme-y', Math.round(y) + 'px');
    app.appendChild(sweep);
    setTimeout(() => sweep.remove(), 760);
  }

  // ---------------------------------------------------------------------------------------------
  // DOM events
  // ---------------------------------------------------------------------------------------------

  function handleDocumentClick(event) {
    const el = event.target && typeof event.target.closest === 'function' ? event.target.closest('[data-action]') : null;
    if (!el || el.disabled) return;
    const action = el.dataset.action;
    const fn = actions[action];
    if (!fn) {
      console.warn('ChatDesk prototype: unhandled action', action);
      return;
    }
    if (el.tagName !== 'INPUT' && el.tagName !== 'TEXTAREA' && el.tagName !== 'SELECT') event.preventDefault();
    try { fn(el, event); }
    catch (error) { console.error(error); showToast('操作未完成，请重试'); }
  }

  function handleDocumentInput(event) {
    const el = event.target;
    if (!el || !el.id) return;
    if (el.id === 'chatSearch') {
      runtime.chatSearch = el.value;
      const list = $('#chatListContent');
      if (list) list.innerHTML = chatListContentHTML();
    } else if (el.id === 'messageInput') {
      autoResizeInput();
    } else if (el.id === 'settingsSearchInput') {
      const results = $('#settingsSearchResults');
      if (results) results.innerHTML = settingsSearchResultsHTML(el.value);
    } else if (el.id === 'callSearchInput') {
      const results = $('#callSearchResults');
      if (results) results.innerHTML = callSearchResultsHTML(el.value);
    } else if (el.id === 'inChatSearchInput') {
      const results = $('#inChatSearchResults');
      if (results && runtime.inChatSearchTarget) results.innerHTML = inChatSearchResultsHTML(runtime.inChatSearchTarget, el.value);
    } else if (el.id === 'statusText') {
      runtime.statusDraftText = el.value;
    }
  }

  function handleDocumentSubmit(event) {
    if (event.target && event.target.id === 'composer') {
      event.preventDefault();
      sendComposerText();
    }
  }

  function init() {
    window.__nativeEvent = function (payload) {
      try {
        const data = typeof payload === 'string' ? JSON.parse(payload) : payload;
        applyUpdate(data);
      } catch (e) { console.warn('ChatDesk native event parse failed', e); }
    };
    window.__handleAndroidBack = function () {
      if (runtime.overlay) { closeOverlay(); return true; }
      if (runtime.viewStack.length > 1) { runtime.viewStack.pop(); renderView(); return true; }
      const cur = currentEntry().name;
      if (TABS.includes(cur) && cur !== 'chats') {
        runtime.viewStack = [{ name: 'chats', params: {} }];
        renderView();
        return true;
      }
      return false;
    };
    window.__chatdeskDebug = { getState: () => state, getRuntime: () => runtime };
    document.addEventListener('click', handleDocumentClick);
    document.addEventListener('input', handleDocumentInput);
    document.addEventListener('submit', handleDocumentSubmit);
    document.addEventListener('pointerdown', handleFxPointerDown, { passive: true });
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && runtime.overlay) { event.preventDefault(); closeOverlay(); }
    });
    if (window.matchMedia) {
      const media = window.matchMedia('(prefers-color-scheme: dark)');
      const listener = () => {
        if (state.settings.theme === 'system') {
          applyTheme();
        }
      };
      if (typeof media.addEventListener === 'function') media.addEventListener('change', listener);
      else if (typeof media.addListener === 'function') media.addListener(listener);
    }
    applyTheme();
    renderView();
    setTimeout(() => {
      if (!runtime.everChecked && runtime.update.state === 'idle') {
        runtime.everChecked = true;
        nativeBridge.checkForUpdate(false);
      }
    }, 950);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
