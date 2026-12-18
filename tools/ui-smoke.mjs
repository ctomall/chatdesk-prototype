#!/usr/bin/env node
/**
 * Browser-level interaction smoke test for the local ChatDesk WebView prototype.
 * Uses Chrome DevTools Protocol directly (Node 22+ built-in WebSocket/fetch) so
 * there are no npm dependencies. Also captures the README screenshots.
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import net from 'node:net';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const WWW = path.join(ROOT, 'app', 'src', 'main', 'assets', 'www');
const SHOTS = path.join(ROOT, 'docs', 'screenshots');
const CHROME_CANDIDATES = [
  process.env.CHROME_PATH,
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'
].filter(Boolean);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function assert(condition, message) {
  if (!condition) throw new Error('ASSERT: ' + message);
  console.log('  ok  ' + message);
}

async function freePort() {
  return new Promise((resolve, reject) => {
    const s = net.createServer();
    s.once('error', reject);
    s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => resolve(p)); });
  });
}

function startStaticServer() {
  const mime = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml' };
  const server = http.createServer((req, res) => {
    let rel = decodeURIComponent((req.url || '/').split('?')[0]);
    if (rel === '/') rel = '/index.html';
    const file = path.join(WWW, rel.replace(/^\/+/, ''));
    if (!file.startsWith(WWW) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
      res.writeHead(404); res.end('not found'); return;
    }
    res.writeHead(200, { 'Content-Type': mime[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => resolve({ server, url: `http://127.0.0.1:${server.address().port}` }));
  });
}

class CDP {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.nextId = 1;
    this.pending = new Map();
    this.errors = [];
    this.warnings = [];
    this.ready = new Promise((resolve, reject) => {
      this.ws.addEventListener('open', resolve);
      this.ws.addEventListener('error', reject);
    });
    this.ws.addEventListener('message', (event) => {
      const msg = JSON.parse(event.data);
      if (msg.id) {
        const p = this.pending.get(msg.id);
        if (!p) return;
        this.pending.delete(msg.id);
        if (msg.error) p.reject(new Error(`${msg.error.message} (${msg.error.code})`));
        else p.resolve(msg.result);
      } else if (msg.method === 'Runtime.exceptionThrown') {
        this.errors.push(msg.params.exceptionDetails.text + ': ' + (msg.params.exceptionDetails.exception?.description || ''));
      } else if (msg.method === 'Runtime.consoleAPICalled') {
        const text = msg.params.args.map((a) => a.value ?? a.description ?? '').join(' ');
        if (msg.params.type === 'error') this.errors.push('console.error: ' + text);
        if (msg.params.type === 'warning') this.warnings.push(text);
      }
    });
  }
  async send(method, params = {}) {
    await this.ready;
    return new Promise((resolve, reject) => {
      const id = this.nextId++;
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  async eval(expression) {
    const result = await this.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true, userGesture: true });
    if (result.exceptionDetails) throw new Error('evaluate failed: ' + (result.exceptionDetails.exception?.description || result.exceptionDetails.text));
    return result.result.value;
  }
  async screenshot(name) {
    const result = await this.send('Page.captureScreenshot', { format: 'png', fromSurface: true, captureBeyondViewport: false });
    const file = path.join(SHOTS, name);
    fs.writeFileSync(file, Buffer.from(result.data, 'base64'));
    console.log('  shot ' + path.relative(ROOT, file));
  }
  close() {
    try { this.ws.close(); } catch (e) { /* noop */ }
  }
}

async function launchChrome() {
  const executable = CHROME_CANDIDATES.find((p) => fs.existsSync(p));
  if (!executable) throw new Error('Chrome/Edge not found. Set CHROME_PATH.');
  const port = await freePort();
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'chatdesk-ui-'));
  const child = spawn(executable, [
    '--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run', '--no-default-browser-check',
    '--disable-extensions', '--disable-background-networking', '--disable-component-update',
    '--remote-debugging-port=' + port, '--user-data-dir=' + profile, 'about:blank'
  ], { stdio: ['ignore', 'ignore', 'ignore'] });
  let version = null;
  for (let i = 0; i < 100; i++) {
    try {
      const r = await fetch(`http://127.0.0.1:${port}/json/version`);
      if (r.ok) { version = await r.json(); break; }
    } catch (e) { /* retry */ }
    await sleep(150);
  }
  if (!version) throw new Error('Chrome DevTools endpoint did not start');
  return { child, port, profile, executable };
}

async function main() {
  fs.mkdirSync(SHOTS, { recursive: true });
  const server = await startStaticServer();
  const chrome = await launchChrome();
  let cdp;
  try {
    const newTarget = await fetch(`http://127.0.0.1:${chrome.port}/json/new`, { method: 'PUT' }).then((r) => r.json());
    cdp = new CDP(newTarget.webSocketDebuggerUrl);
    await cdp.ready;
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: 390, height: 844, deviceScaleFactor: 2, mobile: true, screenWidth: 390, screenHeight: 844
    });
    await cdp.send('Page.navigate', { url: server.url + '/index.html' });
    await sleep(1500);

    const click = (selector) => cdp.eval(`(() => { const el = document.querySelector(${JSON.stringify(selector)}); if (!el) throw new Error('missing selector: ' + ${JSON.stringify(selector)}); el.click(); return true; })()`);
    const clickText = (text, scope = 'button') => cdp.eval(`(() => { const el = Array.from(document.querySelectorAll(${JSON.stringify(scope)})).find((n) => n.textContent.replace(/\\s+/g, ' ').trim().includes(${JSON.stringify(text)})); if (!el) throw new Error('missing text: ' + ${JSON.stringify(text)}); el.click(); return true; })()`);
    const textOf = (selector) => cdp.eval(`(document.querySelector(${JSON.stringify(selector)}) || {}).textContent || ''`);
    const exists = (selector) => cdp.eval(`!!document.querySelector(${JSON.stringify(selector)})`);
    const waitFor = async (expression, label, timeout = 6000) => {
      const end = Date.now() + timeout;
      while (Date.now() < end) {
        if (await cdp.eval(expression)) return true;
        await sleep(120);
      }
      throw new Error('Timed out waiting for ' + label);
    };
    const settleToast = async () => {
      try {
        await waitFor(`(() => { const el = document.querySelector('#toast'); if (!el) return true; return !el.classList.contains('show') && Number(getComputedStyle(el).opacity) < 0.02; })()`, 'toast to disappear', 3900);
      }
      catch (e) { /* a toast can still fade in normal use; screenshots prefer it gone */ }
    };

    console.log('\n[ui-smoke] Chat list');
    assert(await exists('.tabbar .tab-item'), 'bottom navigation rendered');
    assert((await textOf('h1.page-title')) === 'ChatDesk', 'chat list title is ChatDesk');
    const widthInfo = await cdp.eval(`({ innerWidth, doc: document.documentElement.scrollWidth, app: document.querySelector('.app').getBoundingClientRect().width, tabs: document.querySelectorAll('.tabbar .tab-item').length })`);
    console.log('  layout', JSON.stringify(widthInfo));
    assert(widthInfo.innerWidth === 390, 'viewport is 390 CSS px');
    assert(widthInfo.app <= 390.5 && widthInfo.doc <= 390, 'app does not overflow viewport horizontally');
    assert(widthInfo.tabs === 4, 'four bottom tabs');
    await cdp.screenshot('01-chats.png');

    console.log('\n[ui-smoke] Global interaction effects');
    const fxProbe = await cdp.eval(`(() => {
      const el = document.querySelector('.chat-row[data-id="nora"]');
      const r = el.getBoundingClientRect();
      el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerType: 'touch', isPrimary: true, button: 0, clientX: r.left + 24, clientY: r.top + 24 }));
      const ripple = el.querySelector('.fx-ripple');
      return {
        reduced: matchMedia('(prefers-reduced-motion: reduce)').matches,
        host: el.classList.contains('fx-ripple-host'),
        ripples: el.querySelectorAll('.fx-ripple').length,
        rippleSize: ripple ? ripple.offsetWidth : 0,
        motionFast: getComputedStyle(document.documentElement).getPropertyValue('--motion-fast').trim()
      };
    })()`);
    console.log('  ripple probe', JSON.stringify(fxProbe));
    assert(fxProbe.reduced === false, 'normal motion mode is active');
    assert(fxProbe.host && fxProbe.ripples === 1 && fxProbe.rippleSize > 100, 'pointerdown creates a ripple on a list row');
    assert(fxProbe.motionFast === '150ms', 'shared motion token is available');
    const fxCss = await cdp.eval(`(() => {
      const sheet = Array.from(document.styleSheets).find((s) => (s.href || '').includes('styles.css'));
      const hover = Array.from(sheet.cssRules).find((r) => r.media && r.media.mediaText.includes('hover'));
      return { hoverRules: hover ? hover.cssRules.length : 0, rowTransition: getComputedStyle(document.querySelector('.chat-row')).transitionProperty };
    })()`);
    assert(fxCss.hoverRules > 20, 'pointer hover effect rules were parsed');
    assert(fxCss.rowTransition.includes('transform'), 'row press transition is active');
    await sleep(720);
    assert((await cdp.eval(`document.querySelectorAll('.chat-row[data-id="nora"] .fx-ripple').length`)) === 0, 'ripple is removed after its animation');

    console.log('\n[ui-smoke] Search');
    await cdp.eval(`(() => { const el = document.querySelector('#chatSearch'); el.value = 'Nora'; el.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`);
    await sleep(150);
    assert((await cdp.eval(`document.querySelectorAll('#chatListContent .chat-row').length`)) === 1, 'search filters to one chat');
    await cdp.eval(`(() => { const el = document.querySelector('#chatSearch'); el.value = ''; el.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`);
    await sleep(150);
    await click('[data-action="new-chat"]');
    await sleep(220);
    assert((await textOf('.sheet-title')) === '新建会话', 'new chat sheet opened');
    assert((await cdp.eval(`document.querySelectorAll('.sheet .list-row').length`)) > 0, 'new chat sheet lists contacts');
    await click('.sheet-head [data-action="close-overlay"]');
    await sleep(160);

    console.log('\n[ui-smoke] Chat detail, send and attachments');
    await click('.chat-row[data-id="nora"]');
    await sleep(250);
    assert((await textOf('.peer-name')).includes('Nora Lin'), 'Nora chat opened');
    assert((await cdp.eval(`document.querySelectorAll('#messages .msg-row').length`)) === 3, 'seeded messages rendered');
    await click('.chat-peer');
    await sleep(220);
    assert((await textOf('.contact-name')) === 'Nora Lin', 'contact profile opened from chat header');
    assert(await exists('.contact-actions .round-action'), 'contact quick actions rendered');
    await click('[data-action="back"]');
    await sleep(220);
    assert(await exists('#messages'), 'back returns to the same chat');
    await cdp.screenshot('02-chat.png');
    await cdp.eval(`(() => { const el = document.querySelector('#messageInput'); el.value = '明天见！'; el.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`);
    assert(!(await cdp.eval(`document.querySelector('#sendBtn').hidden`)), 'send button appears when there is text');
    await click('#sendBtn');
    await sleep(200);
    assert((await cdp.eval(`document.querySelector('#messages').textContent.includes('明天见！')`)), 'new outgoing message appended');
    assert((await cdp.eval(`document.querySelectorAll('#messages .msg-row.me').length`)) === 2, 'outgoing bubble added');
    await sleep(1750);
    assert(await exists('#messages .msg-row.me:last-child .tick.read'), 'new message shows blue read tick after simulated delivery');

    await click('[data-action="open-attach"]');
    await sleep(200);
    assert((await textOf('.sheet-title')) === '发送', 'attachment sheet opened');
    await cdp.screenshot('03-attachments.png');
    await click('[data-action="attach-kind"][data-kind="quick"]');
    await sleep(200);
    assert((await textOf('.sheet-title')) === '快速回复', 'quick reply sheet opened');
    await click('.quick-reply-row');
    await sleep(200);
    assert(!(await exists('.sheet')), 'quick reply sheet closed');
    assert((await cdp.eval(`document.querySelector('#messageInput').value.length > 0`)), 'quick reply inserted into composer');
    await cdp.eval(`(() => { const el = document.querySelector('#messageInput'); el.value = ''; el.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`);
    await click('[data-action="open-attach"]');
    await sleep(150);
    await click('[data-action="attach-kind"][data-kind="photo"]');
    await sleep(200);
    await click('.photo-choice[data-variant="g2"]');
    await sleep(300);
    assert(await exists('#messages .image-bubble'), 'example image message added');

    await click('[data-action="open-menu"][data-menu="chat"]');
    await sleep(150);
    await clickText('静音通知', '.menu-item');
    await sleep(200);
    assert(await exists('.peer-name .ico'), 'mute state shown in chat header');
    await click('[data-action="back"]');
    await sleep(220);
    assert((await textOf('h1.page-title')) === 'ChatDesk', 'back returns to chat list');

    console.log('\n[ui-smoke] Risk-safety demo');
    await settleToast();
    await click('.chat-row[data-id="kitchen"]');
    await sleep(220);
    assert(await exists('.safety-card'), 'risk safety card rendered');
    await cdp.screenshot('04-risk-chat.png');
    await click('[data-action="risk-link"]');
    await sleep(200);
    assert((await textOf('.dialog-title')).includes('风险演示'), 'risk CTA opens warning instead of external link');
    await click('.dialog-actions .text-btn');
    await sleep(120);
    await click('[data-action="back"]');
    await sleep(200);
    await settleToast();

    console.log('\n[ui-smoke] Calls');
    await click('[data-action="switch-tab"][data-tab="calls"]');
    await sleep(220);
    assert((await textOf('h1.page-title')) === '通话', 'calls tab opened');
    await cdp.screenshot('05-calls.png');
    const beforeCalls = await cdp.eval(`document.querySelectorAll('.call-row').length`);
    await click('.call-row .call-action');
    await sleep(220);
    assert(await exists('.call-screen'), 'simulated call overlay opened');
    await waitFor(`document.querySelector('#callStateText')?.textContent.includes('通话中')`, 'call to connect');
    await sleep(1100);
    const callState = await textOf('#callStateText');
    assert(callState.includes('通话中 · 00:0'), 'call timer running: ' + callState);
    await cdp.screenshot('06-call.png');
    await click('[data-action="call-toggle-mute"]');
    await sleep(140);
    assert((await cdp.eval(`document.querySelector('[data-action="call-toggle-mute"]').getAttribute('aria-pressed')`)) === 'true', 'mute control toggles during simulated call');
    await click('[data-action="call-hangup"]');
    await sleep(250);
    assert(!(await exists('.call-screen')), 'call overlay closed');
    assert((await cdp.eval(`document.querySelectorAll('.call-row').length`)) === beforeCalls + 1, 'new outgoing call appended');
    await settleToast();
    await click('[data-action="call-quick"][data-kind="dialpad"]');
    await sleep(180);
    assert((await textOf('.sheet-title')) === '数字键盘', 'dial pad sheet opened');
    await click('[data-action="dialer-key"][data-key="1"]');
    await click('[data-action="dialer-key"][data-key="2"]');
    await click('[data-action="dialer-key"][data-key="3"]');
    assert((await textOf('#dialerDisplay')) === '123', 'dial pad accumulates digits');
    await click('[data-action="dialer-delete"]');
    assert((await textOf('#dialerDisplay')) === '12', 'dial pad delete removes last digit');
    await click('.sheet-head [data-action="close-overlay"]');
    await sleep(160);

    console.log('\n[ui-smoke] Tools and updates');
    await click('[data-action="switch-tab"][data-tab="tools"]');
    await sleep(220);
    assert((await textOf('h1.page-title')) === '工具', 'tools tab opened');
    assert(await exists('.tools-update'), 'online update entry rendered');
    await cdp.screenshot('07-tools.png');
    await click('[data-action="open-update"]');
    await sleep(300);
    assert((await textOf('h1.page-title')) === '在线更新', 'update page opened');
    await waitFor(`document.querySelector('#updateBody .status-title')?.textContent.includes('发现新版本')`, 'mock update available', 5000);
    await cdp.screenshot('08-update-available.png');
    assert((await textOf('#updateBody .status-title')).includes('1.0.2'), 'latest mock version shown');
    await click('[data-action="download-update"]');
    await waitFor(`document.querySelector('#updateBody .status-title')?.textContent.includes('正在下载')`, 'downloading state');
    await sleep(540);
    await cdp.screenshot('09-update-downloading.png');
    await waitFor(`document.querySelector('#updateBody .status-title')?.textContent.includes('安装包已就绪')`, 'mock update verified and ready', 8000);
    await cdp.screenshot('10-update-ready.png');
    await click('[data-action="install-update"]');
    await sleep(150);
    assert((await textOf('#toast')).includes('浏览器预览'), 'mock install explains Android-only installer');
    await click('[data-action="back"]');
    await sleep(200);
    await settleToast();

    console.log('\n[ui-smoke] Updates stories');
    await click('[data-action="switch-tab"][data-tab="updates"]');
    await sleep(200);
    assert((await textOf('h1.page-title')) === '更新', 'updates tab opened');
    await cdp.screenshot('11-updates.png');
    await click('.status-card');
    await sleep(300);
    assert(await exists('.story-viewer'), 'story viewer opened');
    await cdp.screenshot('12-story.png');
    const firstCaption = await textOf('.story-caption');
    await click('[data-action="story-next"]');
    await sleep(250);
    assert((await textOf('.story-caption')) !== firstCaption, 'story next works');
    await click('[data-action="story-close"]');
    await sleep(200);
    await click('[data-action="compose-status"]');
    await sleep(200);
    await cdp.eval(`(() => { const el = document.querySelector('#statusText'); el.value = '今天也在认真回复每一条消息。'; el.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`);
    await click('[data-action="pick-swatch"][data-bg="sunset"]');
    await sleep(120);
    await cdp.screenshot('13-compose-story.png');
    await click('[data-action="publish-status"]');
    await sleep(350);
    assert(await exists('.story-viewer'), 'newly published status opens viewer');
    await click('[data-action="story-close"]');
    await sleep(200);
    assert((await textOf('.status-card')).includes('今天也在认真回复'), 'published status appears first');
    await settleToast();

    console.log('\n[ui-smoke] Settings and theme');
    await click('[data-action="switch-tab"][data-tab="chats"]');
    await sleep(200);
    await click('[data-action="open-menu"][data-menu="chat-list"]');
    await sleep(150);
    await clickText('设置', '.menu-item');
    await sleep(220);
    assert((await textOf('h1.page-title')) === '设置', 'settings opened from chat list menu');
    await cdp.screenshot('14-settings.png');
    await click('[data-action="open-setting"][data-key="chats"]');
    await sleep(200);
    assert(await exists('.theme-option'), 'chat settings page shows theme options');
    await click('[data-action="set-theme"][data-value="dark"]');
    assert((await cdp.eval(`document.querySelectorAll('#app > .fx-theme-sweep').length`)) === 1, 'theme change plays a radial light sweep');
    await sleep(300);
    assert((await cdp.eval(`document.documentElement.dataset.theme`)) === 'dark', 'dark theme applied');
    await settleToast();
    await cdp.screenshot('15-settings-dark.png');
    await click('[data-action="back"]');
    await sleep(160);
    await click('[data-action="back"]');
    await sleep(160);
    await click('[data-action="open-menu"][data-menu="chat-list"]');
    await sleep(130);
    await clickText('设置', '.menu-item');
    await sleep(180);
    await click('[data-action="open-setting"][data-key="chats"]');
    await sleep(180);
    await click('[data-action="set-theme"][data-value="light"]');
    await sleep(220);
    assert((await cdp.eval(`document.documentElement.dataset.theme`)) === 'light', 'light theme restored');

    console.log('\n[ui-smoke] Repo link preview');
    await click('[data-action="back"]');
    await sleep(140);
    await click('[data-action="open-settings-search"]');
    await sleep(180);
    assert(await exists('#settingsSearchInput'), 'settings search sheet opened');
    await cdp.eval(`(() => { const el = document.querySelector('#settingsSearchInput'); el.value = '更新'; el.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`);
    await sleep(160);
    assert((await textOf('#settingsSearchResults')).includes('在线更新'), 'settings search finds the update row');
    await click('.sheet-head [data-action="close-overlay"]');
    await sleep(160);
    await click('[data-action="open-setting"][data-key="about"]');
    await sleep(220);
    assert((await textOf('h1.page-title')) === '关于原型', 'about page opened');
    await settleToast();
    await cdp.screenshot('16-about.png');

    console.log('\n[ui-smoke] Persistence and narrow viewport');
    await cdp.send('Page.reload', { ignoreCache: true });
    await sleep(1400);
    assert((await cdp.eval(`window.__chatdeskDebug.getState().messages.nora.some((m) => m.text === '明天见！')`)), 'chat message persisted across reload');
    assert((await cdp.eval(`document.documentElement.dataset.theme`)) === 'light', 'light theme persisted across reload');
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: 320, height: 640, deviceScaleFactor: 2, mobile: true, screenWidth: 320, screenHeight: 640
    });
    await cdp.send('Page.reload', { ignoreCache: true });
    await sleep(1300);
    const narrow = await cdp.eval(`({ innerWidth, doc: document.documentElement.scrollWidth, tabs: document.querySelectorAll('.tabbar .tab-item').length, title: document.querySelector('h1.page-title')?.textContent })`);
    console.log('  narrow layout', JSON.stringify(narrow));
    assert(narrow.innerWidth === 320 && narrow.doc <= 320, '320px viewport has no horizontal overflow');
    assert(narrow.tabs === 4 && narrow.title === 'ChatDesk', 'narrow viewport keeps all four tabs');
    await cdp.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
    await sleep(140);
    assert(await cdp.eval(`matchMedia('(prefers-reduced-motion: reduce)').matches`), 'reduced-motion can be emulated');
    const reducedRipples = await cdp.eval(`(() => {
      const el = document.querySelector('.chat-row[data-id="nora"]');
      const r = el.getBoundingClientRect();
      el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'touch', isPrimary: true, button: 0, clientX: r.left + 12, clientY: r.top + 12 }));
      return el.querySelectorAll('.fx-ripple').length;
    })()`);
    assert(reducedRipples === 0, 'reduced-motion mode skips ripple creation');
    await cdp.send('Emulation.setEmulatedMedia', { features: [] });
    await sleep(130);
    assert((await cdp.eval(`matchMedia('(prefers-reduced-motion: reduce)').matches`)) === false, 'normal motion mode restored');

    const finalErrors = cdp.errors.filter((e) => !e.includes('favicon'));
    if (finalErrors.length) {
      console.error('\nBrowser runtime errors:\n' + finalErrors.join('\n'));
      throw new Error('browser runtime errors occurred');
    }
    if (cdp.warnings.length) console.log('\nBrowser warnings (non-fatal):\n' + cdp.warnings.join('\n'));
    console.log('\n[ui-smoke] ALL CHECKS PASSED');
  } finally {
    if (cdp) cdp.close();
    try { await fetch(`http://127.0.0.1:${chrome.port}/json/version`).catch(() => null); } catch (e) { /* noop */ }
    try {
      if (process.platform === 'win32') spawnSync('taskkill', ['/PID', String(chrome.child.pid), '/T', '/F'], { stdio: 'ignore' });
      else chrome.child.kill('SIGKILL');
    } catch (e) { /* noop */ }
    server.server.close();
    await sleep(250);
    try { fs.rmSync(chrome.profile, { recursive: true, force: true }); } catch (e) { /* noop */ }
  }
}

main().catch((error) => {
  console.error('\n[ui-smoke] FAILED: ' + error.message);
  process.exit(1);
});
