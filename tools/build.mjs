#!/usr/bin/env node
/**
 * ChatDesk prototype APK build — no Gradle, no third-party dependencies.
 * Uses the Android SDK command-line build tools directly so the same script works
 * on a Windows workstation and on an ubuntu-latest GitHub Actions runner.
 */
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BUILD = path.join(ROOT, 'build');
const DIST = path.join(ROOT, 'dist');
const IS_WIN = process.platform === 'win32';
const MIN_SDK = 26;
const TARGET_SDK = 34;
const COMPILE_SDK = 36;

const args = process.argv.slice(2);
const skipSign = args.includes('--skip-sign');
const noClean = args.includes('--no-clean');

function fail(msg) {
  console.error('\n[build] ERROR: ' + msg);
  process.exit(1);
}

function readProperties(file) {
  const result = {};
  if (!fs.existsSync(file)) return result;
  for (const raw of fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '').split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const i = line.indexOf('=');
    if (i < 0) continue;
    result[line.slice(0, i).trim()] = line.slice(i + 1).trim();
  }
  return result;
}

function walk(dir, predicate, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(p, predicate, out);
    else if (!predicate || predicate(p)) out.push(p);
  }
  return out;
}

function findSdk() {
  const candidates = [
    process.env.ANDROID_HOME,
    process.env.ANDROID_SDK_ROOT,
    IS_WIN ? 'C:\\Android\\Sdk' : null,
    IS_WIN ? null : '/usr/local/lib/android/sdk',
    IS_WIN ? path.join(os.homedir(), 'AppData', 'Local', 'Android', 'Sdk') : null,
    path.join(os.homedir(), 'Android', 'Sdk'),
  ].filter(Boolean);
  const sdk = candidates.find((p) => fs.existsSync(path.join(p, 'platforms')));
  if (!sdk) fail('Android SDK not found. Set ANDROID_HOME or ANDROID_SDK_ROOT.');
  return sdk;
}

function pickBuildTools(sdk) {
  const root = path.join(sdk, 'build-tools');
  const versions = fs.readdirSync(root).filter((d) => fs.existsSync(path.join(root, d, 'aapt2' + (IS_WIN ? '.exe' : ''))))
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  if (!versions.length) fail('No Android build-tools found in ' + root);
  return { dir: path.join(root, versions[versions.length - 1]), version: versions[versions.length - 1] };
}

function pickPlatform(sdk) {
  const root = path.join(sdk, 'platforms');
  const preferred = path.join(root, 'android-' + COMPILE_SDK, 'android.jar');
  if (fs.existsSync(preferred)) return preferred;
  const dirs = fs.readdirSync(root).filter((d) => /^android-\d+/.test(d)
    && fs.existsSync(path.join(root, d, 'android.jar'))).sort();
  if (!dirs.length) fail('No Android platform android.jar found in ' + root);
  return path.join(root, dirs[dirs.length - 1], 'android.jar');
}

function quoteWin(arg) {
  return /[\s"&|<>^()]/.test(arg) ? '"' + arg.replace(/"/g, '\\"') + '"' : arg;
}

function run(label, tool, toolArgs, extraEnv = {}) {
  console.log(`\n[build] ${label}`);
  console.log('        ' + path.basename(tool) + ' ' + toolArgs.map((a) => a.length > 90 ? a.slice(0, 87) + '…' : a).join(' '));
  let result;
  const env = { ...process.env, ...extraEnv };
  if (IS_WIN && (tool.endsWith('.bat') || tool.endsWith('.cmd'))) {
    // Batch files need cmd.exe. A tiny wrapper avoids Node's deprecated shell:true argument
    // joining and keeps paths / flags with spaces and parentheses intact.
    const wrapper = path.join(BUILD, '_run_tool.cmd');
    const commandLine = ['call', `"${tool}"`, ...toolArgs.map((a) => `"${a.replace(/"/g, '""')}"`)].join(' ');
    fs.writeFileSync(wrapper, `@echo off\r\n${commandLine}\r\nexit /b %ERRORLEVEL%\r\n`);
    result = spawnSync(process.env.ComSpec || 'cmd.exe', ['/d', '/c', wrapper], {
      cwd: ROOT, stdio: 'inherit', env,
    });
  } else {
    result = spawnSync(tool, toolArgs, { cwd: ROOT, stdio: 'inherit', env });
  }
  if (result.error) fail(`${label} could not start: ${result.error.message}`);
  if (result.status !== 0) fail(`${label} failed with exit code ${result.status}`);
  return result;
}

function loadSigning() {
  const file = path.join(ROOT, 'signing', 'credentials.properties');
  const fileProps = readProperties(file);
  const cfg = {
    keystorePath: process.env.KEYSTORE_PATH || fileProps.KEYSTORE_PATH || '',
    storePassword: process.env.KEYSTORE_PASSWORD || fileProps.KEYSTORE_PASSWORD || '',
    alias: process.env.KEY_ALIAS || fileProps.KEY_ALIAS || 'chatdesk',
    keyPassword: process.env.KEY_PASSWORD || fileProps.KEY_PASSWORD || '',
  };
  if (!cfg.keystorePath) {
    const candidates = ['release.p12', 'release.jks', 'release.keystore'].map((n) => path.join(ROOT, 'signing', n));
    cfg.keystorePath = candidates.find((p) => fs.existsSync(p)) || '';
  } else if (!path.isAbsolute(cfg.keystorePath)) {
    cfg.keystorePath = path.resolve(ROOT, cfg.keystorePath);
  }
  return cfg;
}

function main() {
  const props = readProperties(path.join(ROOT, 'app', 'version.properties'));
  const versionName = props.VERSION_NAME || '1.0.0';
  const versionCode = Number(props.VERSION_CODE || '1000000');
  if (!/^\d+\.\d+\.\d+$/.test(versionName)) fail('VERSION_NAME must look like 1.0.0');
  if (!Number.isInteger(versionCode) || versionCode < 1) fail('VERSION_CODE must be a positive integer');
  if (!props.OTA_OWNER || !props.OTA_REPO) fail('OTA_OWNER and OTA_REPO are required in app/version.properties');

  const sdk = findSdk();
  const bt = pickBuildTools(sdk);
  const androidJar = pickPlatform(sdk);
  console.log(`[build] ChatDesk prototype ${versionName} (${versionCode})`);
  console.log(`[build] SDK=${sdk}`);
  console.log(`[build] build-tools=${bt.version}`);

  if (!noClean && fs.existsSync(BUILD)) fs.rmSync(BUILD, { recursive: true, force: true });
  for (const dir of [
    BUILD, path.join(BUILD, 'gen'), path.join(BUILD, 'classes'), path.join(BUILD, 'dex'),
    path.join(BUILD, 'gen', 'com', 'ctomall', 'chatdesk', 'prototype'), DIST,
  ]) fs.mkdirSync(dir, { recursive: true });

  const buildInfo = [
    'package com.ctomall.chatdesk.prototype;',
    '',
    'public final class BuildInfo {',
    `    public static final String VERSION_NAME = "${versionName}";`,
    `    public static final int VERSION_CODE = ${versionCode};`,
    `    public static final String OTA_OWNER = "${props.OTA_OWNER}";`,
    `    public static final String OTA_REPO = "${props.OTA_REPO}";`,
    '    private BuildInfo() {}',
    '}',
    '',
  ].join('\n');
  fs.writeFileSync(path.join(BUILD, 'gen', 'com', 'ctomall', 'chatdesk', 'prototype', 'BuildInfo.java'), buildInfo);

  const aapt2 = path.join(bt.dir, IS_WIN ? 'aapt2.exe' : 'aapt2');
  const resZip = path.join(BUILD, 'resources.zip');
  const baseApk = path.join(BUILD, 'base.apk');
  const manifest = path.join(ROOT, 'app', 'src', 'main', 'AndroidManifest.xml');
  const resDir = path.join(ROOT, 'app', 'src', 'main', 'res');
  const assetsDir = path.join(ROOT, 'app', 'src', 'main', 'assets');
  const genDir = path.join(BUILD, 'gen');

  run('Compile resources', aapt2, ['compile', '--dir', resDir, '-o', resZip]);
  run('Link manifest and resources', aapt2, [
    'link', '-o', baseApk, '-I', androidJar, '--manifest', manifest,
    '-R', resZip, '--java', genDir,
    '--min-sdk-version', String(MIN_SDK), '--target-sdk-version', String(TARGET_SDK),
    '--version-code', String(versionCode), '--version-name', versionName,
    '--replace-version', '--auto-add-overlay',
  ]);
  // Do not pass assets through `aapt2 link -A` on Windows: aapt2 stores multi-level
  // asset paths with backslashes, while AssetManager and WebView look them up with "/".
  // `jar -C` writes portable forward-slash ZIP entries on every host OS.
  run('Add web assets', 'jar', ['uf', baseApk, '-C', path.dirname(assetsDir), path.basename(assetsDir)]);

  const javaFiles = [
    ...walk(path.join(ROOT, 'app', 'src', 'main', 'java'), (p) => p.endsWith('.java')),
    ...walk(genDir, (p) => p.endsWith('.java')),
  ];
  const classesDir = path.join(BUILD, 'classes');
  run('Compile Java', 'javac', [
    '-encoding', 'UTF-8', '-source', '8', '-target', '8', '-nowarn',
    '-classpath', androidJar, '-d', classesDir, ...javaFiles,
  ]);

  const classesJar = path.join(BUILD, 'classes.jar');
  run('Package class files', 'jar', ['cf', classesJar, '-C', classesDir, '.']);
  const dexDir = path.join(BUILD, 'dex');
  const d8 = path.join(bt.dir, IS_WIN ? 'd8.bat' : 'd8');
  run('Dex with d8', d8, ['--release', '--lib', androidJar, '--min-api', String(MIN_SDK), '--output', dexDir, classesJar]);

  run('Add classes.dex to APK', 'jar', ['uf', baseApk, '-C', dexDir, 'classes.dex']);
  const alignedApk = path.join(BUILD, 'aligned.apk');
  const zipalign = path.join(bt.dir, IS_WIN ? 'zipalign.exe' : 'zipalign');
  run('Align APK', zipalign, ['-f', '4', baseApk, alignedApk]);

  const apkName = `chatdesk-prototype-v${versionName}.apk`;
  const outApk = path.join(DIST, apkName);
  if (skipSign) {
    fs.copyFileSync(alignedApk, outApk);
    console.log('\n[build] WARNING: unsigned APK built because --skip-sign was used');
  } else {
    const signing = loadSigning();
    if (!fs.existsSync(signing.keystorePath)) {
      fail(`Signing keystore not found at ${signing.keystorePath || '(empty)'}. ` +
        'Create signing/release.p12 and signing/credentials.properties, or set KEYSTORE_PATH/KEYSTORE_PASSWORD/KEY_ALIAS/KEY_PASSWORD.');
    }
    if (!signing.storePassword) fail('No signing password configured.');
    const apksigner = path.join(bt.dir, IS_WIN ? 'apksigner.bat' : 'apksigner');
    run('Sign APK (v2/v3)', apksigner, [
      'sign', '--ks', signing.keystorePath, '--ks-key-alias', signing.alias,
      '--ks-pass', 'env:CHATDESK_STORE_PASSWORD', '--key-pass', 'env:CHATDESK_KEY_PASSWORD',
      '--out', outApk, alignedApk,
    ], { CHATDESK_STORE_PASSWORD: signing.storePassword, CHATDESK_KEY_PASSWORD: signing.keyPassword || signing.storePassword });
    run('Verify APK signature', apksigner, ['verify', '--verbose', '--print-certs', outApk]);
  }

  const bytes = fs.readFileSync(outApk);
  const sha256 = crypto.createHash('sha256').update(bytes).digest('hex');
  const info = {
    name: 'ChatDesk 原型',
    packageName: 'com.ctomall.chatdesk.prototype',
    versionName,
    versionCode,
    minSdk: MIN_SDK,
    targetSdk: TARGET_SDK,
    compileSdk: COMPILE_SDK,
    apk: apkName,
    sizeBytes: bytes.length,
    sha256,
    otaOwner: props.OTA_OWNER,
    otaRepo: props.OTA_REPO,
  };
  fs.writeFileSync(path.join(DIST, 'build-info.json'), JSON.stringify(info, null, 2) + '\n');
  console.log('\n[build] OK');
  console.log(`        ${outApk}`);
  console.log(`        ${bytes.length} bytes  sha256=${sha256}`);
}

main();
