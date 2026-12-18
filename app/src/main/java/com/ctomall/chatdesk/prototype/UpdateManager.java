package com.ctomall.chatdesk.prototype;

import android.content.ClipData;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.pm.Signature;
import android.content.pm.SigningInfo;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.List;
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * GitHub Releases powered updater.
 *
 * Flow: GET /repos/{owner}/{repo}/releases/latest -> read update.json + *.apk assets
 * -> download to cacheDir/updates -> SHA-256 + package/signature checks -> system installer.
 *
 * No accessibility service, root or silent install is involved. Android always asks the user
 * to confirm installation in the system package installer.
 */
public final class UpdateManager {

    public interface EventListener {
        void onUpdateEvent(JSONObject snapshot);
    }

    private static final class ReleaseInfo {
        String tagName = "";
        String versionName = "";
        long versionCode = 0;
        String notes = "";
        String apkUrl = "";
        String apkFileName = "";
        String sha256 = "";
        long sizeBytes = 0;
        String htmlUrl = "";
        String publishedAt = "";

        JSONObject toJson() {
            JSONObject o = new JSONObject();
            try {
                o.put("tagName", tagName);
                o.put("versionName", versionName);
                o.put("versionCode", versionCode);
                o.put("notes", notes);
                o.put("apkUrl", apkUrl);
                o.put("apkFileName", apkFileName);
                o.put("sha256", sha256);
                o.put("sizeBytes", sizeBytes);
                o.put("htmlUrl", htmlUrl);
                o.put("publishedAt", publishedAt);
            } catch (Exception ignored) {
            }
            return o;
        }
    }

    private static final String USER_AGENT = "ChatDeskPrototype/" + BuildInfo.VERSION_NAME + " (Android)";
    private static final String API_URL = "https://api.github.com/repos/" + BuildInfo.OTA_OWNER
            + "/" + BuildInfo.OTA_REPO + "/releases/latest";

    private final Context context;
    private final EventListener listener;
    private final ExecutorService executor = Executors.newSingleThreadExecutor();
    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private final Object lock = new Object();
    private final String packageName;
    private final long installedVersionCode;
    private final String installedVersionName;

    private String state = "idle";
    private String message = "";
    private long checkedAt = 0L;
    private ReleaseInfo latest;
    private long progressBytes = 0L;
    private long progressTotal = 0L;
    private boolean downloading = false;
    private boolean awaitingPermission = false;
    private volatile boolean cancelRequested = false;
    private File downloadedApk;

    public UpdateManager(Context context, EventListener listener) {
        this.context = context.getApplicationContext();
        this.listener = listener;
        this.packageName = this.context.getPackageName();
        PackageInfo own = null;
        try {
            own = this.context.getPackageManager().getPackageInfo(packageName, 0);
        } catch (Exception ignored) {
        }
        if (own != null) {
            installedVersionCode = versionCodeOf(own);
            installedVersionName = own.versionName == null ? BuildInfo.VERSION_NAME : own.versionName;
        } else {
            installedVersionCode = BuildInfo.VERSION_CODE;
            installedVersionName = BuildInfo.VERSION_NAME;
        }
    }

    public void checkForUpdate(final boolean userInitiated) {
        synchronized (lock) {
            if ("checking".equals(state) || downloading || "verifying".equals(state)
                    || "installing".equals(state) || "needs_permission".equals(state)) {
                return;
            }
            state = "checking";
            message = "正在连接 GitHub Releases…";
            downloading = false;
            emitSnapshotLocked();
        }
        executor.execute(() -> {
            try {
                ReleaseInfo remote = fetchLatest();
                synchronized (lock) {
                    latest = remote;
                    checkedAt = System.currentTimeMillis();
                    progressBytes = 0L;
                    progressTotal = remote.sizeBytes;
                    if (remote.versionCode > installedVersionCode) {
                        state = "available";
                        message = "发现新版本 v" + remote.versionName;
                    } else {
                        state = "up_to_date";
                        message = "当前已是最新版本";
                    }
                    finished();
                }
            } catch (Exception e) {
                synchronized (lock) {
                    checkedAt = System.currentTimeMillis();
                    state = "error";
                    message = friendlyError(e);
                    finished();
                }
            }
            emitSnapshot();
        });
    }

    public void downloadUpdate() {
        final ReleaseInfo info;
        synchronized (lock) {
            if (latest == null) {
                state = "error";
                message = "请先检查更新";
                emitSnapshotLocked();
                return;
            }
            if (downloading || "checking".equals(state) || "verifying".equals(state)
                    || "installing".equals(state) || "needs_permission".equals(state)) {
                return;
            }
            info = latest;
            downloading = true;
            cancelRequested = false;
            state = "downloading";
            message = "正在从 GitHub 下载安装包…";
            progressBytes = 0L;
            progressTotal = info.sizeBytes;
            emitSnapshotLocked();
        }
        executor.execute(() -> downloadInBackground(info));
    }

    private void downloadInBackground(ReleaseInfo info) {
        File dir = new File(context.getCacheDir(), "updates");
        if (!dir.isDirectory() && !dir.mkdirs()) {
            finishDownloadWithError("无法创建更新缓存目录");
            return;
        }
        File target = new File(dir, info.apkFileName);
        File part = new File(dir, info.apkFileName + ".part");
        HttpURLConnection conn = null;
        OutputStream out = null;
        InputStream in = null;
        try {
            if (part.exists() && !part.delete()) {
                throw new IOException("无法清理旧的临时文件");
            }
            conn = (HttpURLConnection) new URL(info.apkUrl).openConnection();
            conn.setConnectTimeout(15000);
            conn.setReadTimeout(30000);
            conn.setInstanceFollowRedirects(true);
            conn.setRequestProperty("User-Agent", USER_AGENT);
            conn.setRequestProperty("Accept", "application/octet-stream");
            int code = conn.getResponseCode();
            if (code < 200 || code >= 300) {
                throw new IOException("下载安装包失败（HTTP " + code + "）");
            }
            long total = info.sizeBytes > 0 ? info.sizeBytes : conn.getContentLengthLong();
            synchronized (lock) {
                progressTotal = total;
                progressBytes = 0L;
            }
            in = conn.getInputStream();
            out = new FileOutputStream(part);
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] buffer = new byte[64 * 1024];
            long read = 0L;
            long lastEmit = 0L;
            while (true) {
                if (cancelRequested) {
                    throw new CancelledException();
                }
                int n = in.read(buffer);
                if (n <= 0) break;
                out.write(buffer, 0, n);
                digest.update(buffer, 0, n);
                read += n;
                synchronized (lock) {
                    progressBytes = read;
                }
                long now = System.currentTimeMillis();
                if (now - lastEmit > 120L) {
                    lastEmit = now;
                    emitSnapshot();
                }
            }
            out.flush();
            out.close();
            out = null;
            in.close();
            in = null;
            if (info.sizeBytes > 0 && read != info.sizeBytes) {
                throw new IOException("安装包大小与更新清单不一致");
            }
            synchronized (lock) {
                progressBytes = read;
                progressTotal = read;
                state = "verifying";
                message = "下载完成，正在校验安装包…";
                emitSnapshotLocked();
            }
            String actualSha = hex(digest.digest());
            if (info.sha256 != null && !info.sha256.isEmpty()
                    && !actualSha.equalsIgnoreCase(info.sha256)) {
                throw new SecurityException("SHA-256 校验失败，已拒绝安装");
            }
            if (!part.renameTo(target)) {
                if (target.exists()) target.delete();
                if (!part.renameTo(target)) {
                    throw new IOException("无法保存下载的安装包");
                }
            }
            verifyApk(target, info);
            synchronized (lock) {
                downloadedApk = target;
                downloading = false;
                message = "校验通过，正在打开系统安装器…";
            }
            beginInstall();
        } catch (CancelledException e) {
            if (out != null) try { out.close(); } catch (Exception ignored) {}
            if (in != null) try { in.close(); } catch (Exception ignored) {}
            if (part.exists()) part.delete();
            synchronized (lock) {
                downloading = false;
                cancelRequested = false;
                state = "available";
                message = "下载已取消";
                progressBytes = 0L;
                finished();
                emitSnapshotLocked();
            }
        } catch (Exception e) {
            if (out != null) try { out.close(); } catch (Exception ignored) {}
            if (in != null) try { in.close(); } catch (Exception ignored) {}
            if (part.exists()) part.delete();
            finishDownloadWithError(friendlyError(e));
        } finally {
            if (conn != null) conn.disconnect();
        }
    }

    private void finishDownloadWithError(String text) {
        synchronized (lock) {
            downloading = false;
            cancelRequested = false;
            state = "error";
            message = text;
            finished();
            emitSnapshotLocked();
        }
    }

    public void cancelDownload() {
        synchronized (lock) {
            if ("downloading".equals(state)) cancelRequested = true;
        }
    }

    /** Open the installer, or first send the user to the per-app "install unknown apps" screen. */
    public void installUpdate() {
        synchronized (lock) {
            if (downloadedApk == null || !downloadedApk.isFile()) {
                state = "error";
                message = "没有可安装的更新包，请重新检查更新";
                emitSnapshotLocked();
                return;
            }
        }
        beginInstall();
    }

    private void beginInstall() {
        File apk;
        synchronized (lock) {
            apk = downloadedApk;
        }
        if (apk == null || !apk.isFile()) {
            failInstall("更新包不存在");
            return;
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && !hasInstallPermission()) {
            synchronized (lock) {
                awaitingPermission = true;
                state = "needs_permission";
                message = "请允许本应用安装未知应用；授权后返回即可继续";
                emitSnapshotLocked();
            }
            mainHandler.post(this::openPermissionSettings);
            return;
        }
        synchronized (lock) {
            state = "installing";
            message = "已打开系统安装器，请确认安装";
            emitSnapshotLocked();
        }
        launchInstaller(apk);
    }

    private void failInstall(String text) {
        synchronized (lock) {
            state = "error";
            message = text;
            emitSnapshotLocked();
        }
    }

    private void launchInstaller(File apk) {
        mainHandler.post(() -> {
            try {
                Uri uri = Uri.parse("content://" + packageName + ".fileprovider/updates/" + apk.getName());
                Intent intent = new Intent(Intent.ACTION_VIEW);
                intent.setDataAndType(uri, "application/vnd.android.package-archive");
                intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_GRANT_READ_URI_PERMISSION);
                intent.setClipData(ClipData.newRawUri("ChatDesk update", uri));
                context.startActivity(intent);
            } catch (Exception e) {
                failInstall("无法打开系统安装器：" + e.getMessage());
            }
        });
    }

    private void openPermissionSettings() {
        try {
            Intent intent = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES);
            intent.setData(Uri.parse("package:" + packageName));
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            context.startActivity(intent);
        } catch (Exception first) {
            try {
                Intent fallback = new Intent(Settings.ACTION_SECURITY_SETTINGS);
                fallback.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                context.startActivity(fallback);
            } catch (Exception e) {
                failInstall("无法打开安装权限设置：" + e.getMessage());
            }
        }
    }

    private boolean hasInstallPermission() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return true;
        return context.getPackageManager().canRequestPackageInstalls();
    }

    /** Called from MainActivity.onResume. */
    public void onResume() {
        boolean shouldLaunch = false;
        boolean changed = false;
        synchronized (lock) {
            if (awaitingPermission) {
                awaitingPermission = false;
                if (hasInstallPermission()) {
                    state = "installing";
                    message = "已获得安装权限，正在打开系统安装器…";
                    shouldLaunch = true;
                } else {
                    state = "needs_permission";
                    message = "尚未允许安装未知应用；再次点击可继续授权";
                }
                changed = true;
            } else if ("installing".equals(state)) {
                state = "ready";
                message = "系统安装尚未完成，可再次打开安装器";
                changed = true;
            }
        }
        if (changed) emitSnapshot();
        if (shouldLaunch) {
            File apk;
            synchronized (lock) {
                apk = downloadedApk;
            }
            if (apk != null) launchInstaller(apk);
        }
    }

    public JSONObject getStateSnapshot() {
        synchronized (lock) {
            return snapshotLocked();
        }
    }

    public String getLatestReleasePage() {
        synchronized (lock) {
            if (latest != null && latest.htmlUrl != null && latest.htmlUrl.startsWith("https://github.com/")) {
                return latest.htmlUrl;
            }
        }
        return "https://github.com/" + BuildInfo.OTA_OWNER + "/" + BuildInfo.OTA_REPO + "/releases";
    }

    public void shutdown() {
        cancelRequested = true;
        executor.shutdownNow();
    }

    // ---------------------------------------------------------------------------------------------
    // GitHub fetch and APK verification
    // ---------------------------------------------------------------------------------------------

    private ReleaseInfo fetchLatest() throws Exception {
        JSONObject release = new JSONObject(httpGetText(API_URL, "application/vnd.github+json"));
        String tag = release.optString("tag_name", "").trim();
        JSONArray assets = release.optJSONArray("assets");
        if (assets == null) assets = new JSONArray();
        JSONObject manifestAsset = null;
        List<JSONObject> apkAssets = new ArrayList<>();
        for (int i = 0; i < assets.length(); i++) {
            JSONObject a = assets.optJSONObject(i);
            if (a == null) continue;
            String name = a.optString("name", "");
            if ("update.json".equalsIgnoreCase(name)) manifestAsset = a;
            if (name.toLowerCase(Locale.ROOT).endsWith(".apk")) apkAssets.add(a);
        }
        if (apkAssets.isEmpty()) {
            throw new IOException("最新 Release 中没有 APK 安装包");
        }

        JSONObject manifest = null;
        if (manifestAsset != null) {
            String manifestText = httpGetText(manifestAsset.optString("browser_download_url"), "application/octet-stream");
            manifest = new JSONObject(manifestText);
        }

        String expectedApkName = manifest == null ? "" : manifest.optString("apkAsset", "");
        JSONObject apkAsset = null;
        if (!expectedApkName.isEmpty()) {
            for (JSONObject a : apkAssets) {
                if (expectedApkName.equals(a.optString("name", ""))) {
                    apkAsset = a;
                    break;
                }
            }
            if (apkAsset == null) {
                throw new IOException("更新清单指定的 APK 不在该 Release 中");
            }
        } else {
            apkAsset = apkAssets.get(0);
        }

        ReleaseInfo info = new ReleaseInfo();
        info.tagName = tag;
        info.htmlUrl = release.optString("html_url", "");
        info.publishedAt = release.optString("published_at", "");
        info.notes = release.optString("body", "");
        info.apkFileName = apkAsset.optString("name", "chatdesk-update.apk");
        info.apkUrl = apkAsset.optString("browser_download_url", "");
        info.sizeBytes = apkAsset.optLong("size", 0L);

        if (manifest != null) {
            info.versionCode = manifest.optLong("versionCode", 0L);
            info.versionName = manifest.optString("versionName", "");
            if (info.versionCode <= 0 || info.versionName.isEmpty()) {
                throw new IOException("更新清单缺少有效的版本信息");
            }
            info.sha256 = manifest.optString("sha256", "").toLowerCase(Locale.ROOT);
            if (!isSha256(info.sha256)) {
                throw new IOException("更新清单缺少有效的 SHA-256 校验值");
            }
            long manifestSize = manifest.optLong("sizeBytes", 0L);
            if (manifestSize > 0 && info.sizeBytes > 0 && manifestSize != info.sizeBytes) {
                throw new IOException("更新清单的文件大小与 Release 资产不一致");
            }
            if (manifestSize > 0) info.sizeBytes = manifestSize;
            String manifestNotes = manifest.optString("notes", "");
            if (!manifestNotes.isEmpty()) info.notes = manifestNotes;
            String manifestDate = manifest.optString("publishedAt", "");
            if (!manifestDate.isEmpty()) info.publishedAt = manifestDate;
        } else {
            // Compatibility fallback for releases without update.json. SHA-256 is skipped,
            // but package identity, version code and signer certificate are still enforced.
            info.versionName = normalizeVersionName(tag);
            info.versionCode = parseVersionCode(tag);
        }
        if (info.apkUrl.isEmpty()) {
            throw new IOException("该 Release 的 APK 资产没有下载地址");
        }
        return info;
    }

    private String httpGetText(String url, String accept) throws IOException {
        HttpURLConnection conn = null;
        try {
            conn = (HttpURLConnection) new URL(url).openConnection();
            conn.setConnectTimeout(15000);
            conn.setReadTimeout(20000);
            conn.setInstanceFollowRedirects(true);
            conn.setRequestProperty("User-Agent", USER_AGENT);
            conn.setRequestProperty("Accept", accept);
            conn.setRequestProperty("X-GitHub-Api-Version", "2022-11-28");
            int code = conn.getResponseCode();
            InputStream stream = code >= 200 && code < 300 ? conn.getInputStream() : conn.getErrorStream();
            String body = stream == null ? "" : new String(readAll(stream), StandardCharsets.UTF_8);
            if (code < 200 || code >= 300) {
                if (code == 404) throw new IOException("未找到公开的 Release");
                if (code == 403 || code == 429) throw new IOException("GitHub API 暂时受限（HTTP " + code + "）");
                throw new IOException("GitHub 返回 HTTP " + code);
            }
            return body;
        } finally {
            if (conn != null) conn.disconnect();
        }
    }

    private void verifyApk(File apk, ReleaseInfo info) throws Exception {
        PackageManager pm = context.getPackageManager();
        int flags = Build.VERSION.SDK_INT >= Build.VERSION_CODES.P
                ? PackageManager.GET_SIGNING_CERTIFICATES : PackageManager.GET_SIGNATURES;
        PackageInfo archive = pm.getPackageArchiveInfo(apk.getAbsolutePath(), flags);
        if (archive == null) throw new SecurityException("无法读取安装包信息");
        if (!packageName.equals(archive.packageName)) {
            throw new SecurityException("安装包包名与当前应用不一致");
        }
        long archiveCode = versionCodeOf(archive);
        if (archiveCode != info.versionCode) {
            throw new SecurityException("安装包版本号与更新清单不一致");
        }
        if (archiveCode <= installedVersionCode) {
            throw new SecurityException("安装包版本并不高于当前版本");
        }
        String[] archiveSigners = signerDigests(archive);
        PackageInfo own = pm.getPackageInfo(packageName, flags);
        String[] ownSigners = signerDigests(own);
        if (archiveSigners.length == 0 || !Arrays.equals(archiveSigners, ownSigners)) {
            throw new SecurityException("安装包签名与当前应用不一致，已拒绝安装");
        }
        if (info.sha256 != null && !info.sha256.isEmpty()) {
            String actual = sha256File(apk);
            if (!actual.equalsIgnoreCase(info.sha256)) {
                throw new SecurityException("安装包 SHA-256 校验失败，已拒绝安装");
            }
        }
    }

    private static String[] signerDigests(PackageInfo info) throws Exception {
        Signature[] signatures;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            SigningInfo signingInfo = info.signingInfo;
            if (signingInfo == null) return new String[0];
            signatures = signingInfo.getApkContentsSigners();
        } else {
            signatures = info.signatures;
        }
        if (signatures == null) return new String[0];
        List<String> digests = new ArrayList<>();
        for (Signature signature : signatures) {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            digests.add(hex(md.digest(signature.toByteArray())));
        }
        Collections.sort(digests);
        return digests.toArray(new String[0]);
    }

    private static long versionCodeOf(PackageInfo info) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            return info.getLongVersionCode();
        }
        return info.versionCode;
    }

    private static String sha256File(File file) throws Exception {
        MessageDigest digest = MessageDigest.getInstance("SHA-256");
        InputStream in = new FileInputStream(file);
        try {
            byte[] buffer = new byte[64 * 1024];
            while (true) {
                int n = in.read(buffer);
                if (n <= 0) break;
                digest.update(buffer, 0, n);
            }
        } finally {
            in.close();
        }
        return hex(digest.digest());
    }

    private static String hex(byte[] bytes) {
        StringBuilder out = new StringBuilder(bytes.length * 2);
        for (byte b : bytes) out.append(String.format(Locale.ROOT, "%02x", b & 0xff));
        return out.toString();
    }

    private static byte[] readAll(InputStream stream) throws IOException {
        try {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buffer = new byte[16 * 1024];
            while (true) {
                int n = stream.read(buffer);
                if (n <= 0) break;
                out.write(buffer, 0, n);
            }
            return out.toByteArray();
        } finally {
            stream.close();
        }
    }

    static String normalizeVersionName(String tag) {
        String v = tag == null ? "" : tag.trim();
        if (v.startsWith("v") || v.startsWith("V")) v = v.substring(1);
        return v;
    }

    /** 1.0.1 -> 1000001. Used only when a legacy release has no update.json. */
    static long parseVersionCode(String tag) {
        Matcher m = Pattern.compile("(\\d+)\\.(\\d+)(?:\\.(\\d+))?").matcher(tag == null ? "" : tag);
        if (!m.find()) return 0L;
        long major = Long.parseLong(m.group(1));
        long minor = Long.parseLong(m.group(2));
        long patch = m.group(3) == null ? 0L : Long.parseLong(m.group(3));
        return major * 1_000_000L + minor * 1_000L + patch;
    }

    private static boolean isSha256(String text) {
        return text != null && text.matches("[0-9a-f]{64}");
    }

    private static String friendlyError(Exception e) {
        if (e instanceof java.net.UnknownHostException) return "网络不可用，请检查连接后重试";
        if (e instanceof java.net.SocketTimeoutException) return "网络超时，请稍后重试";
        String text = e.getMessage();
        if (text != null && !text.trim().isEmpty()) return text;
        return "操作失败，请稍后重试";
    }

    // ---------------------------------------------------------------------------------------------
    // State snapshots
    // ---------------------------------------------------------------------------------------------

    private JSONObject snapshotLocked() {
        JSONObject o = new JSONObject();
        try {
            o.put("type", "update");
            o.put("state", state);
            o.put("message", message);
            o.put("currentVersionName", installedVersionName);
            o.put("currentVersionCode", installedVersionCode);
            o.put("checkedAt", checkedAt);
            o.put("progressBytes", progressBytes);
            o.put("progressTotal", progressTotal);
            o.put("latest", latest == null ? JSONObject.NULL : latest.toJson());
            o.put("canInstall", hasInstallPermission());
        } catch (Exception ignored) {
        }
        return o;
    }

    private void emitSnapshot() {
        JSONObject snapshot;
        synchronized (lock) {
            snapshot = snapshotLocked();
        }
        listener.onUpdateEvent(snapshot);
    }

    private void emitSnapshotLocked() {
        listener.onUpdateEvent(snapshotLocked());
    }

    private void finished() {
        downloading = false;
        cancelRequested = false;
    }

    private static final class CancelledException extends IOException {
        CancelledException() {
            super("cancelled");
        }
    }
}
