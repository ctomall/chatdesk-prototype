#!/usr/bin/env node
/**
 * Turns a freshly built dist/build-info.json into the GitHub Release assets:
 *   dist/update.json     — machine-readable manifest consumed by the Android app
 *   dist/release-body.md — human-readable release page body
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'dist');

function fail(message) {
  console.error('[release] ERROR: ' + message);
  process.exit(1);
}

const props = Object.fromEntries(fs.readFileSync(path.join(ROOT, 'app', 'version.properties'), 'utf8')
  .replace(/^\uFEFF/, '').split(/\r?\n/).filter((l) => l.trim() && !l.trim().startsWith('#'))
  .map((l) => { const i = l.indexOf('='); return [l.slice(0, i).trim(), l.slice(i + 1).trim()]; }));
const infoPath = path.join(DIST, 'build-info.json');
if (!fs.existsSync(infoPath)) fail('dist/build-info.json missing. Run `node tools/build.mjs` first.');
const info = JSON.parse(fs.readFileSync(infoPath, 'utf8'));
const versionName = props.VERSION_NAME;
const versionCode = Number(props.VERSION_CODE);
if (info.versionName !== versionName || Number(info.versionCode) !== versionCode) {
  fail('build-info.json does not match app/version.properties.');
}
const notesPath = path.join(ROOT, 'release-notes', `v${versionName}.md`);
if (!fs.existsSync(notesPath)) fail(`Missing release notes: release-notes/v${versionName}.md`);
const notes = fs.readFileSync(notesPath, 'utf8').trim();
const publishedAt = process.env.RELEASE_PUBLISHED_AT || new Date().toISOString();
const apkPath = path.join(DIST, info.apk);
if (!fs.existsSync(apkPath)) fail('Built APK missing: ' + apkPath);
if (!/^[0-9a-f]{64}$/.test(info.sha256 || '')) fail('Invalid APK SHA-256 in build-info.json');

const manifest = {
  versionName,
  versionCode,
  apkAsset: info.apk,
  sha256: info.sha256,
  sizeBytes: info.sizeBytes,
  publishedAt,
  notes
};
fs.writeFileSync(path.join(DIST, 'update.json'), JSON.stringify(manifest, null, 2) + '\n');

const body = [
  notes,
  '',
  '---',
  '',
  '### 下载',
  '',
  `- 安装包：\`${info.apk}\`（${(info.sizeBytes / 1024).toFixed(1)} KB）`,
  `- SHA-256：\`${info.sha256}\``,
  `- versionCode：\`${versionCode}\` · 包名：\`${info.packageName}\``,
  '',
  '### 安装与升级',
  '',
  '- 首次安装：下载 APK，按系统提示允许安装来自此来源的应用。',
  '- 在线升级：启动 **ChatDesk 原型 v1.0.0** → **工具 → 在线更新** → **检查更新** → **一键升级**。',
  '- 系统安装器会再确认一次。Android 不允许普通应用静默覆盖安装，这是系统安全限制。',
  '- 后续版本必须使用相同的签名证书；升级器还会校验 `update.json` 里的 SHA-256、versionCode、包名和签名。',
  '',
  '### 更新机制',
  '',
  '应用读取本仓库最新非草稿、非预发布的 GitHub Release，解析 `update.json` 与 `*.apk` 资产。',
  'GitHub Actions 使用与本仓库 Secret 中保存的同一签名密钥构建并发布 APK。',
  ''
].join('\n');
fs.writeFileSync(path.join(DIST, 'release-body.md'), body + '\n');
console.log('[release] wrote dist/update.json and dist/release-body.md');
console.log(`[release] v${versionName} (${versionCode}) · ${info.apk} · sha256=${info.sha256}`);

