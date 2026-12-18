package com.ctomall.chatdesk.prototype;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.util.Log;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.webkit.ConsoleMessage;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;

import org.json.JSONObject;

public final class MainActivity extends Activity {

    private static final String TAG = "ChatDeskPrototype";
    private static final String LIGHT_BAR = "#F7F7F2";
    private static final String DARK_BAR = "#111310";
    private static final String START_URL = "file:///android_asset/www/index.html";

    private WebView webView;
    private UpdateManager updateManager;

    @SuppressLint({"SetJavaScriptEnabled", "AddJavascriptInterface"})
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        applySystemTheme("light");

        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(Color.parseColor(LIGHT_BAR));
        webView = new WebView(this);
        webView.setBackgroundColor(Color.parseColor(LIGHT_BAR));
        root.addView(webView, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        setContentView(root);

        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setAllowFileAccess(true);
        settings.setAllowContentAccess(true);
        settings.setAllowFileAccessFromFileURLs(false);
        settings.setAllowUniversalAccessFromFileURLs(false);
        settings.setSupportZoom(false);
        settings.setBuiltInZoomControls(false);
        settings.setDisplayZoomControls(false);
        settings.setMediaPlaybackRequiresUserGesture(true);
        settings.setTextZoom(100);
        settings.setCacheMode(WebSettings.LOAD_DEFAULT);

        updateManager = new UpdateManager(this, this::emitUpdateEvent);
        webView.addJavascriptInterface(new NativeBridge(), "ChatDeskNative");
        webView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                String scheme = uri.getScheme();
                if ("file".equals(scheme)) return false;
                if ("https".equals(scheme) || "http".equals(scheme)) {
                    openExternal(uri.toString());
                }
                return true;
            }
        });
        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onConsoleMessage(ConsoleMessage consoleMessage) {
                Log.d(TAG, consoleMessage.message() + " @ " + consoleMessage.lineNumber());
                return true;
            }
        });
        webView.loadUrl(START_URL);
    }

    private void emitUpdateEvent(JSONObject snapshot) {
        runOnUiThread(() -> {
            if (webView == null) return;
            String js = "window.__nativeEvent && window.__nativeEvent(" + JSONObject.quote(snapshot.toString()) + ");";
            webView.evaluateJavascript(js, null);
        });
    }

    private void applySystemTheme(String effectiveTheme) {
        boolean dark = "dark".equals(effectiveTheme);
        Window window = getWindow();
        int color = Color.parseColor(dark ? DARK_BAR : LIGHT_BAR);
        window.setStatusBarColor(color);
        window.setNavigationBarColor(color);
        if (webView != null) webView.setBackgroundColor(color);
        int flags = 0;
        if (!dark) {
            flags |= View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                flags |= View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
            }
        }
        window.getDecorView().setSystemUiVisibility(flags);
    }

    private void openExternal(String url) {
        if (url == null || !(url.startsWith("https://github.com/") || url.startsWith("https://api.github.com/"))) {
            Toast.makeText(this, "原型仅允许打开 GitHub 链接", Toast.LENGTH_SHORT).show();
            return;
        }
        try {
            Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            startActivity(intent);
        } catch (Exception e) {
            Toast.makeText(this, "未找到可打开链接的应用", Toast.LENGTH_SHORT).show();
        }
    }

    private final class NativeBridge {
        @JavascriptInterface
        public String getDeviceInfo() {
            JSONObject o = new JSONObject();
            try {
                o.put("versionName", updateManager.getStateSnapshot().optString("currentVersionName", BuildInfo.VERSION_NAME));
                o.put("versionCode", updateManager.getStateSnapshot().optLong("currentVersionCode", BuildInfo.VERSION_CODE));
                o.put("packageName", getPackageName());
                o.put("otaOwner", BuildInfo.OTA_OWNER);
                o.put("otaRepo", BuildInfo.OTA_REPO);
                o.put("sdkInt", Build.VERSION.SDK_INT);
                o.put("device", Build.MANUFACTURER + " " + Build.MODEL);
                o.put("platform", "android-webview");
            } catch (Exception ignored) {
            }
            return o.toString();
        }

        @JavascriptInterface
        public String getUpdateState() {
            return updateManager.getStateSnapshot().toString();
        }

        @JavascriptInterface
        public void checkForUpdate(boolean userInitiated) {
            updateManager.checkForUpdate(userInitiated);
        }

        @JavascriptInterface
        public void downloadUpdate() {
            updateManager.downloadUpdate();
        }

        @JavascriptInterface
        public void cancelDownload() {
            updateManager.cancelDownload();
        }

        @JavascriptInterface
        public void installUpdate() {
            updateManager.installUpdate();
        }

        @JavascriptInterface
        public void openReleasesPage() {
            openExternal("https://github.com/" + BuildInfo.OTA_OWNER + "/" + BuildInfo.OTA_REPO + "/releases");
        }

        @JavascriptInterface
        public void openLatestReleasePage() {
            openExternal(updateManager.getLatestReleasePage());
        }

        @JavascriptInterface
        public void openRepositoryPage() {
            openExternal("https://github.com/" + BuildInfo.OTA_OWNER + "/" + BuildInfo.OTA_REPO);
        }

        @JavascriptInterface
        public void setSystemTheme(String effectiveTheme) {
            runOnUiThread(() -> applySystemTheme(effectiveTheme));
        }

        @JavascriptInterface
        public void toast(String text) {
            runOnUiThread(() -> Toast.makeText(MainActivity.this, text, Toast.LENGTH_SHORT).show());
        }
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (updateManager != null) updateManager.onResume();
    }

    @Override
    public void onBackPressed() {
        if (webView == null) {
            super.onBackPressed();
            return;
        }
        webView.evaluateJavascript(
                "(function(){try{return !!(window.__handleAndroidBack && window.__handleAndroidBack());}catch(e){return false;}})()",
                new ValueCallback<String>() {
                    @Override
                    public void onReceiveValue(String value) {
                        if (!"true".equals(value)) finish();
                    }
                });
    }

    @Override
    protected void onDestroy() {
        if (updateManager != null) updateManager.shutdown();
        if (webView != null) {
            ViewGroup parent = (ViewGroup) webView.getParent();
            if (parent != null) parent.removeView(webView);
            webView.removeJavascriptInterface("ChatDeskNative");
            webView.destroy();
            webView = null;
        }
        super.onDestroy();
    }
}

