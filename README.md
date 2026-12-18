# ChatDesk 原型

一个以所提供 WhatsApp Business 截图为视觉参考的 Android 可交互原型，带有 **GitHub Releases 驱动的在线一键升级**。

> 这不是 WhatsApp 官方客户端，不连接任何真实聊天、通话或商业服务。所有联系人、号码、消息、业务数据和近况内容都是虚构示例，只保存在这台设备上。

当前原生正式版按 v1.0.2 还原：Kotlin + Jetpack Compose 的 [ChatDesk 原生版 v2.0.2](https://github.com/ctomall/chatdesk)（独立包名，可与此原型并存）。早先的 Ctomall AI Desk 改版提案保留在 [FORMAL_DESIGN.md](docs/FORMAL_DESIGN.md) 作为后续参考，未用于当前交付。本文档所述可安装 APK 仍是交互原型，不接入真实客户数据。

![聊天列表](docs/screenshots/01-chats.png)

| 会话与附件 | 风险提示演示 | 在线升级 |
| --- | --- | --- |
| ![会话](docs/screenshots/02-chat.png) | ![风险提示](docs/screenshots/04-risk-chat.png) | ![在线升级](docs/screenshots/08-update-available.png) |

## 直接下载

- **想体验在线升级**：先安装 [v1.0.0 APK](https://github.com/ctomall/chatdesk-prototype/releases/download/v1.0.0/chatdesk-prototype-v1.0.0.apk)。打开应用 → **工具 → 在线更新 → 检查更新 → 一键升级**。仓库最新 Release 是 v1.0.2，v1.0.0 会发现它并完成升级。
- **直接使用最新版**：[v1.0.2 APK](https://github.com/ctomall/chatdesk-prototype/releases/latest/download/chatdesk-prototype-v1.0.2.apk) · [全部 Releases](https://github.com/ctomall/chatdesk-prototype/releases)

要求 Android 8.0 及以上（minSdk 26，targetSdk 34）。首次侧载时，系统可能会要求允许当前来源安装未知应用。

“一键升级”会自动完成**检查版本 → 下载 APK → 校验 SHA-256 / 包名 / versionCode / 签名证书 → 打开系统安装器**。Android 不允许普通应用静默覆盖安装，所以最后的系统安装确认和首次“允许安装未知应用”需要你点一次；这是系统安全边界，不是升级失败。

## 升级演示怎么走

1. 安装 v1.0.0（不要先装最新版）。
2. 打开 **ChatDesk 原型**。应用启动后会静默检查 GitHub Release，工具 Tab 上会出现小绿点。
3. 进入 **工具 → 在线更新**（设置 → 在线更新也可以）。页面会显示 **发现新版本 v1.0.2**、更新说明和“一键升级”。
4. 点 **一键升级**，看到下载进度和校验步骤。下载完成后应用会先请求“安装未知应用”权限；按引导授权并返回，应用自动打开系统安装器。
5. 在系统安装器里确认安装。重新打开应用后，更新页的当前版本会变成 **v1.0.2**，再次检查显示已是最新版本。

升级地址：`https://api.github.com/repos/ctomall/chatdesk-prototype/releases/latest`。仓库必须是公开的，否则未登录的 APK 读不到 Release。

## 原型里有什么

| 范围 | 可交互内容 |
| --- | --- |
| 聊天 | 搜索会话、联系人与消息；打开会话、已读/未读、发送文字、送达与已读回执演示、静音、拉黑、举报、添加到联系人 |
| 附件与快捷操作 | 附件面板、快速回复填入输入框、示例图片（4 种渐变）、位置消息、表情、联系人提示、相机/文档占位提示 |
| 风险与安全 | 仿冒“账号异常，24 小时内验证”的可疑消息；醒目的安全提示；点击“开始验证”只显示风险说明，不会打开外链 |
| 通话 | 通话列表、模拟拨号、数字键盘、通话页接通计时、静音/扬声器切换、挂断并写入通话记录 |
| 更新 | 近况卡片与全屏查看、自动播放进度、手动下一条/上一条、发布文字近况并选择 7 种渐变背景 |
| 工具 | 7 天效果卡片、目录浏览、问候消息/离开消息开关与文案、快速回复增删、推广/活动/列表说明页 |
| 设置与资料 | 商家资料页、业务账户与安全提示、聊天锁定、主题（浅色/深色/跟随系统）、通知与隐私开关、设备/存储/社交等演示页 |
| 在线更新 | 启动静默检查、手动检查、发现新版本、下载进度、取消下载、校验、安装权限引导、系统安装器、失败重试与状态说明 |
| 全局交互动效 | 全组件点击涟漪、按压回弹、输入聚焦、开关拉伸回弹、悬停抬升与主按钮扫光、消息/回执/徽标入场、下载进度流光、主题光波；`prefers-reduced-motion` 下自动降级 |

所有业务数据在 `localStorage` 中，可以随时在 **关于原型 → 清除演示数据并重置** 中恢复初始状态。原型的“相机、文档、投票、真实通话、广告、云端备份”等按钮都有明确占位提示，不会假装已实现。

## 更新架构

```text
Android Activity (MainActivity, Java)
  │  加载 file:///android_asset/www/index.html
  ▼
离线 WebView 应用 (app/src/main/assets/www: HTML + CSS + JS，无外部依赖、无网络字体)
  │  JavaScriptInterface: ChatDeskNative
  ▼
UpdateManager (纯 Android SDK / HttpURLConnection)
  │  GET /repos/ctomall/chatdesk-prototype/releases/latest
  │  → 读取 update.json 与 APK 资产
  │  → 下载到 cacheDir/updates/*.apk.part → 校验 → 重命名为 .apk
  │  → 包名 / versionCode / 签名证书 → 交给 FileProvider
  ▼
UpdateFileProvider（只读 cacheDir/updates/*.apk，临时 URI grant）
  ▼
Android 系统 Package Installer（必须由用户确认）
```

每个 Release 都要上传两个资产：

- `update.json`：`versionName`、`versionCode`、`apkAsset`、`sha256`、`sizeBytes`、`publishedAt`、`notes`；
- `chatdesk-prototype-vX.Y.Z.apk`：使用固定签名密钥签名的 APK。

应用在决定“有新版本”前不会仅依赖 Release 标题：它会读取 `update.json`，下载后在本机重算 SHA-256，并检查 APK 的包名等于 `com.ctomall.chatdesk.prototype`、versionCode 高于当前版本、签名证书与当前应用一致。更新源只接受 HTTPS 的 `github.com` / `api.github.com` 链接。

> GitHub Actions 和 Android 安装器都不能替代发布者的账号安全。仓库公开后任何人都能读 Release，但只有持有同一签名私钥发布的 APK 才能覆盖安装；私钥和它的密码不要提交进仓库。

## 源码结构

```text
app/src/main/
  AndroidManifest.xml
  java/com/ctomall/chatdesk/prototype/
    MainActivity.java           Activity + WebView 容器 + JS bridge + 返回键/主题栏
    UpdateManager.java          GitHub API、下载、SHA-256、APK 签名与权限流程
    UpdateFileProvider.java     只读 APK 的 ContentProvider
  assets/www/
    index.html                  本地 SVG 图标 sprite + 应用外壳
    styles.css                  设计变量、组件、页面、浮层、深色主题
    app.js                      本地数据、虚拟路由、交互、模拟更新（仅浏览器预览回退）
  res/                          自适应应用图标、MAV 主题、颜色和字符串
app/version.properties          版本与更新仓库坐标（构建脚本会注入 BuildInfo）
tools/
  build.mjs                     aapt2 → javac → d8 → zipalign → apksigner（无 Gradle/无 npm 依赖）
  make-release.mjs              生成 update.json 与 release-body.md
  ui-smoke.mjs                  通过 Chrome DevTools Protocol 做交互冒烟并生成截图
release-notes/                  每个版本的中文更新说明
.github/workflows/release.yml  推送 v* tag 后用相同密钥构建并发布 GitHub Release
signing/                        本地签名材料，被 .gitignore 排除
dist/                           构建输出，被 .gitignore 排除；最终 Release 资产在 GitHub Releases
docs/                           截图、设计规范、验证记录
```

## 本地构建

环境：JDK 17 或 21、Node.js 22+、Android SDK Platform 36 与 Build-Tools 36.0.0。macOS/Linux/Windows 均可，脚本直接调用 SDK 工具，不需要 Gradle，也不需要联网安装 npm 包。

```powershell
# 1) 生成一次并妥善保存签名密钥（后续所有版本都必须用它）
keytool -genkeypair -storetype PKCS12 -keystore signing/release.p12 -alias chatdesk `
  -keyalg RSA -keysize 3072 -validity 10000 -dname "CN=Ctomall ChatDesk Prototype,O=Ctomall,C=CN"

# 2) 在 signing/credentials.properties 写本地签名配置（不要提交）
# KEYSTORE_PATH=signing/release.p12
# KEYSTORE_PASSWORD=...
# KEY_ALIAS=chatdesk
# KEY_PASSWORD=...

node tools/build.mjs
node tools/make-release.mjs

# 可选：无需 Android 设备，用本机 Chrome 在 390×844 视口做交互冒烟并重拍 docs/screenshots
node tools/ui-smoke.mjs
```

`node tools/build.mjs --skip-sign` 可在没有密钥时生成未签名 APK，仅用于检查打包。`build.mjs` 会从 `app/version.properties` 生成 `BuildInfo.java`，所以不需要额外的 Gradle 插件或 BuildConfig。

Windows 上 `aapt2 link -A` 会把多级资产路径写成反斜杠；本脚本不使用该参数，而是用 JDK `jar -C ... assets` 写入 `assets/www/...` 的正斜杠 ZIP 条目，保证 WebView 能读到 `file:///android_asset/www/index.html`。

## 发布新版本（GitHub Actions）

1. 修改 `app/version.properties` 的 `VERSION_NAME` 和 `VERSION_CODE`（例如 `1.0.2` / `1000002`）。
2. 新建 `release-notes/v1.0.2.md`，文案会进入 `update.json`，展示在应用更新页。
3. 在仓库 Actions Secrets 中配置（Values 不要打印到日志）：

   | Secret | 值 |
   | --- | --- |
   | `CHATDESK_KEYSTORE_BASE64` | `signing/release.p12` 的 base64 |
   | `CHATDESK_KEYSTORE_PASSWORD` | keystore 密码 |
   | `CHATDESK_KEY_ALIAS` | `chatdesk` |
   | `CHATDESK_KEY_PASSWORD` | key 密码 |

4. 提交并推送版本改动，然后：

```bash
git tag v1.0.2
git push origin v1.0.2
```

tag 触发 `.github/workflows/release.yml`：校验 tag 与 `VERSION_NAME` 一致 → 解码密钥 → 构建签名 APK → 生成 `update.json`/发布正文 → 创建 GitHub Release 并上传 APK 与清单。发布完成后，旧版本的应用在下次检查时就能看到它。

如果改了仓库名或 owner，要同时修改 `app/version.properties` 的 `OTA_OWNER`/`OTA_REPO` 并重新发版；已安装旧包的更新源不会自动改。修改 `applicationId` 会变成另一个 App，不能覆盖升级旧包。

## 验证与已知边界

当前验证的工具链、命令与结果见 [docs/QA.md](docs/QA.md)。简要说明：

- 已用 Chrome 159 的 390×844 设备视口完成 UI 交互冒烟并保存 16 张截图；浏览器里 GitHub 更新页是模拟数据（`ui-smoke.mjs`）。
- 本地和 GitHub Actions 均能产出签名 APK；`apksigner verify` 校验 v2/v3 签名；Release 的 `update.json` 与实际 APK SHA-256 一致。
- 当前构建环境**没有 Android 模拟器或已连接的 Android 真机**，因此“在系统安装器里实际点确认并覆盖升级”这一步无法在此自动验证；发布后的 GitHub API、资产、签名与校验值已单独核对（详见 QA）。
- 原型没有真实聊天/通话后端，也不是官方 WhatsApp 客户端。风险消息只是本地安全交互演示。

## License

[MIT](LICENSE) · 这是独立原创原型；参考截图中的商标、品牌与真实账号信息不属于本项目。
