# 验证记录

记录时间：2026-12-18（Asia/Shanghai）。最终下载地址以 [GitHub Releases](https://github.com/ctomall/chatdesk-prototype/releases) 为准；下表为本次实际产出的官方 Release 资产。

## 1. 官方 Release 资产

| 项目 | v1.0.0 | v1.0.1 | **v1.0.2（当前 latest）** |
| --- | --- | --- | --- |
| tag | `v1.0.0` | `v1.0.1` | `v1.0.2` |
| versionCode / versionName | `1000000` / `1.0.0` | `1000001` / `1.0.1` | `1000002` / `1.0.2` |
| APK 大小 | 82,782 bytes | 82,781 bytes | **86,877 bytes** |
| APK SHA-256 | `10bbae23c4a97766531c775c83b118754599860907f6cf85518e6872f780dab8` | `fd67edb16025fe0711d497bc16f5819aa723a870d8dc1de0e7e78e6bc872e12c` | `84f5ee5963b1d29d6624cef98afb19265dc023807777c5a5bbf36723fad0933c` |
| `update.json` SHA-256 是否等于下载 APK | ✅ 相等 | ✅ 相等 | ✅ 相等 |
| `update.json` 大小是否等于下载 APK | ✅ 相等 | ✅ 相等 | ✅ 相等 |
| Actions 构建运行 | [50215507258](https://github.com/ctomall/chatdesk-prototype/actions/runs/50215507258) ✅ success | [50215597573](https://github.com/ctomall/chatdesk-prototype/actions/runs/50215597573) ✅ success | [50222302603](https://github.com/ctomall/chatdesk-prototype/actions/runs/50222302603) ✅ success |
| 签名方案 | v2 ✅ / v3 ✅ | v2 ✅ / v3 ✅ | v2 ✅ / v3 ✅ |
| 签名证书 SHA-256 | `9597893cc81d8d05e3a8a109fe960c6c4c7abfccce6efb436a8100ada7598697` | 同左（同一密钥） | 同左（同一密钥） |

`aapt2 dump badging` 确认三个包名都是 `com.ctomall.chatdesk.prototype`，minSdk 26、targetSdk 34。`zipalign -c 4` 三者均返回 0（对齐成功）。官方 v1.0.2 APK 通过 `apksigner verify --verbose --print-certs`，v2/v3 为 true，证书指纹与之前的版本一致。下载的官方 APK 与源码中的前端资产逐文件 SHA-256 比对一致：`index.html`、`styles.css`、`app.js` 均一致，且 ZIP 中路径为 `assets/www/index.html` 等正斜杠路径。

`update.json` 实际内容（v1.0.2）包含：`versionName=1.0.2`、`versionCode=1000002`、`apkAsset=chatdesk-prototype-v1.0.2.apk`、`sha256` 与上表一致、`sizeBytes=86877`、中文更新说明。

## 2. 浏览器交互冒烟

命令：`node tools/ui-smoke.mjs`

环境：Windows，Chrome 159.0.8154.107，Node.js 24.22.1，通过 Chrome DevTools Protocol 设置为 390×844 CSS px、DPR 2、mobile 视口。

结果：`[ui-smoke] ALL CHECKS PASSED`，无未捕获的浏览器异常或 `console.error`。该脚本每次使用全新临时 Chrome profile（空 localStorage），并在最后生成 16 张图片到 `docs/screenshots/`。

已覆盖的真实交互：

- 四 Tab 布局在 390px 与 320px 均不横向溢出；会话搜索过滤；新建会话底部面板；
- 打开 Nora 会话 → 输入并发送消息 → 状态由发送到送达/已读（蓝双勾）；
- 从会话头部进入资料页并返回同一会话；
- 附件面板、快速回复填入输入框、示例图片消息；
- 会话菜单静音 → 头部状态变化 → 返回聊天列表；
- 风险会话安全卡 → “开始验证”只弹风险说明 → 关闭；
- 通话 Tab → 模拟呼叫 → 接通计时 → 静音切换 → 挂断 → 通话记录 +1；数字键盘输入/删除；
- 工具 Tab → 更新提示横幅 → 在线更新 → 模拟发现 1.0.2 → 模拟下载/进度 → 校验 → 就绪 → 浏览器模拟安装提示；
- 近况卡片 → 全屏查看 → 下一条 → 关闭 → 发布文字近况（选择晚霞背景）→ 新近况排到第一张；
- 聊天列表菜单 → 设置 → 聊天设置 → 切换深色 → 恢复浅色；主题状态落到 `data-theme`；
- 设置搜索实时过滤并找到“在线更新”；关于原型（文案、版本与更新入口）；
- 刷新页面后，已发送消息与主题设置仍在；320×640 窄屏下无横向溢出、四 Tab 完整。
- **全局交互动效（v1.0.2）**：在 `.chat-row` 上派发 `pointerdown` 后得到 1 个 `.fx-ripple`（800px，宿主带 `.fx-ripple-host`），滑杆 720ms 后自动移除；`--motion-fast=150ms`；悬停媒体块成功解析（>20 条规则）；行的 `transition-property` 含 `transform`；切换主题时 `#app > .fx-theme-sweep` 出现；`prefers-reduced-motion: reduce` 时 ripple 数为 0，恢复后 `matchMedia` 为 false。

浏览器预览的更新源是 `app.js` 内的 mock（明确标注“模拟更新数据”，当前指向 1.0.2）；真实 Android 客户端完全走 `UpdateManager` 的 GitHub 请求，不经过这个 mock。截图里的 1.0.2 是浏览器 mock 数据，与正式 v1.0.2 版本号一致但界面流程只用于展示状态。

辅助静态检查：

- `node --check app/src/main/assets/www/app.js` 通过。
- 扫描 `data-action` 与 `icon()`/数据图标名，所有引用的图标 symbol 存在；模板中的静态 `data-action` 全部在 action 表中有定义（动态生成的设置行/操作入口由共享 action 处理）。

## 3. 原生构建与 APK 验证

本地命令：`node tools/build.mjs`，随后 `node tools/make-release.mjs`。

- 工具链：JDK 21（Actions 使用 JDK 17），Android SDK Platform 36，Build-Tools 36.0.0，Node 24（Actions 使用 Node 22）。
- `javac` 编译 `MainActivity`、`UpdateManager`、`UpdateFileProvider` 和生成的 `BuildInfo` 成功；`d8` 输出 `classes.dex`；`aapt2`/`jar`/`zipalign`/`apksigner` 均通过。
- `aapt2 dump xmltree` 确认权限只有 `INTERNET`、`ACCESS_NETWORK_STATE`、`REQUEST_INSTALL_PACKAGES`；没有存储、相机、通讯录或电话权限。
- Provider `com.ctomall.chatdesk.prototype.fileprovider`：`exported=false`、`grantUriPermissions=true`、`authorities` 与代码一致。
- 初始 `aapt2 link -A` 在 Windows 上会把 `assets/www/app.js` 写成反斜杠条目，已改为 `jar -C ... assets` 写入 `assets/www/...`；官方 CI APK 也复核为正确正斜杠路径。
- `apksigner verify --verbose --print-certs` 对官方 v1.0.0 / v1.0.1 / v1.0.2 均输出 `Verifies`，v2/v3 为 true，签名证书与本地签名密钥一致。

## 4. GitHub Release 链路核对

1. 创建公开仓库 `ctomall/chatdesk-prototype`，推送 `main` 与带注释 tag。
2. 使用 `gh secret set` 写入 Actions Secrets：`CHATDESK_KEYSTORE_BASE64`、`CHATDESK_KEYSTORE_PASSWORD`、`CHATDESK_KEY_ALIAS`、`CHATDESK_KEY_PASSWORD`（没有写进仓库文件/日志）。
3. 推送 `v1.0.0`、`v1.0.1`、`v1.0.2` tag，三次 workflow 均成功；v1.0.2 的 run 为 50222302603。
4. 请求公开 API `GET https://api.github.com/repos/ctomall/chatdesk-prototype/releases/latest`：返回 `tag_name=v1.0.2`、非 draft / 非 prerelease，资产为 `chatdesk-prototype-v1.0.2.apk`（86,877 bytes）与 `update.json`（660 bytes）。
5. 用 `gh release download` 下载官方资产，核对 APK 实际 SHA-256 与 `update.json.sha256` 完全相同；三个版本的证书指纹完全相同。
6. 检查官方 v1.0.0 APK 的 `update.json` 记录 `versionCode=1000000`，latest 的 v1.0.2 是 `1000002`；`UpdateManager` 的版本比较会判定“有更新”。v1.0.1 → v1.0.2 也可升级（1000002 > 1000001）。

> 早期两次 workflow 失败发生在 Android SDK setup（已移除会尝试安装废弃 `tools` 包的 `android-actions/setup-android@v3`；随后修复 `yes | sdkmanager` 在 GitHub 默认 `pipefail` 下的 SIGPIPE）。失败运行没有创建 Release，不影响最终结果；成功运行链接见上表。

## 5. 未能在本环境完成的验证（请手动过一遍）

本机没有 Android 模拟器（`emulator -list-avds` 为空、SDK 无 emulator/system image）或已连接的 Android 设备（`adb devices` 为空），因此以下**真机专属路径**没有在本环境点击执行：

- 在 Android 设备上打开 WebView 本地页面（已保证 `assets/www` 的 ZIP 路径正确、签名与 Java 编译通过）；
- 系统“安装未知应用”设置页的授权往返；
- 系统 Package Installer 对 `content://…fileprovider/updates/…apk` URI 的读取与确认安装；
- 从 v1.0.0 覆盖安装 v1.0.2 后重启应用看到版本变化。

建议的真机验收步骤：安装 v1.0.0 → 打开 **工具 → 在线更新** → 检查更新 → 一键升级 → 首次按提示允许安装未知应用 → 返回自动弹系统安装器 → 确认安装 → 重新打开 → 查看 **关于原型** 显示 v1.0.2 / build 1000002；再打开更新页应显示“当前已是最新版本”。若在真机遇到日志错误，可先用 Chrome `chrome://inspect` 的 WebView 调试通道查看页面 console（本构建未开启 `setWebContentsDebuggingEnabled`；可按需在 `MainActivity` 中加入调试开关后临时构建）。

## 6. 其他边界

- 所有联系人、消息与近况均为原型示例；账号名和显示名称经过改写，电话号码使用明显占位的 555 / 138 0000 格式，不对应真实联系人。此前调试阶段生成的旧发布资产已删除。
- 这只是可交互原型：不连接真实消息/通话/商业服务；所有联系方式、聊天、近况和目录都是虚构本地数据。
- 没有后台静默安装、Root 利用或可访问性滥用：Android 侧只能请求系统安装器，最终仍需用户确认。
- 更新通道依赖公开 GitHub API；API 未登录限额为每小时 60 次/IP，个人使用足够，产品化需要缓存/认证/备用源。
- 请把 `signing/release.p12` 与密码备份到安全位置，并把同一份密钥配置到 Actions Secrets；丢失私钥或更换签名密钥将无法覆盖升级旧包。
