package com.akshera.hrms;

import android.app.Activity;
import android.app.DownloadManager;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.os.Environment;
import android.view.Gravity;
import android.view.View;
import android.view.WindowInsets;
import android.webkit.CookieManager;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.TextView;
import android.widget.Toast;

public class MainActivity extends Activity {
    private boolean rendererStopped = false;
    private final android.os.Handler loadHandler = new android.os.Handler(android.os.Looper.getMainLooper());
    private Runnable loadTimeout;
    private String HOME = "http://192.168.2.16:8093/employee";
    private static final int FILE_REQUEST = 100;
    private WebView webView;
    private TextView errorMessage;
    private Button retry;
    private ProgressBar progress;
    private ValueCallback<Uri[]> fileCallback;
    private android.webkit.GeolocationPermissions.Callback locationCallback;
    private String locationOrigin;
    private static final int LOCATION_REQUEST = 301;
    private void finishLocation(boolean allow) {
        if (locationCallback != null) {
            locationCallback.invoke(locationOrigin, allow && trusted(Uri.parse(locationOrigin)), false);
            locationCallback = null; locationOrigin = null;
        }
    }
    @Override
    public void onRequestPermissionsResult(int code, String[] permissions, int[] results) {
        super.onRequestPermissionsResult(code, permissions, results);
        if (code == LOCATION_REQUEST) finishLocation(checkSelfPermission(android.Manifest.permission.ACCESS_FINE_LOCATION) == android.content.pm.PackageManager.PERMISSION_GRANTED);
    }

    private boolean needsOfficeRoute() {
        String host = Uri.parse(HOME).getHost();
        return host != null && (host.startsWith("192.168.") || host.startsWith("10.") || host.startsWith("127.") || host.matches("172\\.(1[6-9]|2[0-9]|3[01])\\..*"));
    }
    private boolean cellularWithoutVpn() {
        android.net.ConnectivityManager manager = (android.net.ConnectivityManager)getSystemService(CONNECTIVITY_SERVICE);
        android.net.NetworkCapabilities caps = manager.getNetworkCapabilities(manager.getActiveNetwork());
        return caps != null && caps.hasTransport(android.net.NetworkCapabilities.TRANSPORT_CELLULAR) && !caps.hasTransport(android.net.NetworkCapabilities.TRANSPORT_VPN);
    }
    private void showConnectionFailure(String detail) {
        if (loadTimeout != null) loadHandler.removeCallbacks(loadTimeout);
        progress.setVisibility(View.GONE);
        errorMessage.setText("Cannot reach Akshara HRMS\n\n" + detail + "\n\nServer: " + HOME + "\n\nYour account and saved punches remain on the HRMS server. Retry after connecting.");
        errorMessage.setVisibility(View.VISIBLE); retry.setVisibility(View.VISIBLE);
        if (webView != null) webView.setVisibility(View.GONE);
    }
    private void loadHome() {
        if(rendererStopped){recreate();return;}
        if (needsOfficeRoute() && cellularWithoutVpn()) {
            showConnectionFailure("This is a private office address. Mobile data cannot reach it without the office VPN. Connect to office Wi-Fi or the approved VPN. Public HTTPS access is still to be configured."); return;
        }
        errorMessage.setText("Connecting to Akshara HRMS...\nPlease wait while your employee portal loads.");
        errorMessage.setVisibility(View.VISIBLE);retry.setVisibility(View.GONE);webView.setVisibility(View.VISIBLE);webView.loadUrl(HOME);
    }
    private boolean trusted(Uri uri) {
        Uri home = Uri.parse(HOME);
        return home.getScheme().equalsIgnoreCase(uri.getScheme())
            && home.getHost().equalsIgnoreCase(uri.getHost()) && home.getPort() == uri.getPort();
    }

    private void connectionSettings() {
        android.widget.EditText input = new android.widget.EditText(this);
        input.setSingleLine(true);
        input.setInputType(android.text.InputType.TYPE_CLASS_TEXT | android.text.InputType.TYPE_TEXT_VARIATION_URI);
        input.setText(HOME);
        input.setPadding(28, 20, 28, 20);
        new android.app.AlertDialog.Builder(this).setTitle("Connect to Akshara HRMS")
            .setMessage("Office server: http://192.168.2.16:8093/employee\nUse office Wi-Fi or the approved office VPN. Ask HR before changing the server address. This review app connects to the server shown below.")
            .setView(input).setNegativeButton("Cancel", null)
            .setPositiveButton("Connect", (dialog, which) -> {
                String value = input.getText().toString().trim();
                Uri uri = Uri.parse(value);
                if (uri.getHost() == null || uri.getUserInfo() != null || !("http".equals(uri.getScheme()) || "https".equals(uri.getScheme()))) {
                    Toast.makeText(this, "Enter a valid HTTP or HTTPS server address.", Toast.LENGTH_LONG).show(); return;
                }
                HOME = value;
                getPreferences(MODE_PRIVATE).edit().putString("server", HOME).apply();
                webView.clearHistory();
                errorMessage.setVisibility(View.GONE); retry.setVisibility(View.GONE); webView.setVisibility(View.VISIBLE);
                loadHome();
            }).show();
    }

    @Override
    public void onCreate(Bundle state) {
        super.onCreate(state);
        HOME = getPreferences(MODE_PRIVATE).getString("server", HOME);
        LinearLayout layout = new LinearLayout(this);
        layout.setOrientation(LinearLayout.VERTICAL);
        layout.setBackgroundColor(Color.rgb(240,247,247));
        getWindow().setStatusBarColor(Color.rgb(17,69,91));
        getWindow().setNavigationBarColor(Color.rgb(17,69,91));
        layout.setOnApplyWindowInsetsListener((view, insets) -> {
            
            view.setPadding(insets.getSystemWindowInsetLeft(), insets.getSystemWindowInsetTop(), insets.getSystemWindowInsetRight(), insets.getSystemWindowInsetBottom());
            return insets;
        });
        TextView title = new TextView(this);
        title.setText("Akshara HRMS · Employee");
        title.setTextSize(20);
        title.setTypeface(null, android.graphics.Typeface.BOLD);
        title.setBackground(new android.graphics.drawable.GradientDrawable(android.graphics.drawable.GradientDrawable.Orientation.LEFT_RIGHT,new int[]{Color.rgb(17,69,91),Color.rgb(8,126,101)}));
        title.setTextColor(Color.WHITE);
        title.setPadding(24, 24, 24, 24);
        layout.addView(title);
        Button connection = new Button(this);
        connection.setText("Connection settings");
        connection.setAllCaps(false);
        connection.setTextColor(Color.rgb(33, 119, 172));
        connection.setOnClickListener(view -> connectionSettings());
        layout.addView(connection);

        progress = new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal);
        layout.addView(progress, new LinearLayout.LayoutParams(-1, 4));
        errorMessage = new TextView(this);
        errorMessage.setText("Connecting to Akshara HRMS...");
        errorMessage.setTextSize(16);
        errorMessage.setTextColor(Color.rgb(17,69,91));
        errorMessage.setPadding(24, 24, 24, 16);
        errorMessage.setGravity(Gravity.CENTER);
        errorMessage.setVisibility(View.GONE);
        layout.addView(errorMessage);
        retry = new Button(this);
        retry.setText("Retry connection");
        retry.setAllCaps(false);
        retry.setVisibility(View.GONE);
        retry.setOnClickListener(view -> {
            errorMessage.setVisibility(View.GONE);
            retry.setVisibility(View.GONE);
            webView.setVisibility(View.VISIBLE);
            loadHome();
        });
        layout.addView(retry);
        webView = new WebView(this);
        layout.addView(webView, new LinearLayout.LayoutParams(-1, 0, 1));
        setContentView(layout);

        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setGeolocationEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(true);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setSupportZoom(true);
        settings.setBuiltInZoomControls(true);
        settings.setDisplayZoomControls(false);
        CookieManager.getInstance().setAcceptCookie(true);
        CookieManager.getInstance().setAcceptThirdPartyCookies(webView, false);

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public void onPageStarted(WebView view, String url, android.graphics.Bitmap icon) {
                if (loadTimeout != null) loadHandler.removeCallbacks(loadTimeout);
                progress.setVisibility(View.VISIBLE);
                loadTimeout = () -> { view.stopLoading();showConnectionFailure("The server did not finish loading within 25 seconds. Check office Wi-Fi/VPN and the running HRMS server."); };
                loadHandler.postDelayed(loadTimeout,25000);
            }
            @Override
            public void onReceivedHttpError(WebView view, WebResourceRequest request, android.webkit.WebResourceResponse response) {
                if(request.isForMainFrame())showConnectionFailure("The server returned HTTP " + response.getStatusCode() + ". Ask HR to check the application service.");
            }
            @Override
            public void onReceivedSslError(WebView view, android.webkit.SslErrorHandler handler, android.net.http.SslError error) {
                handler.cancel();showConnectionFailure("The HTTPS certificate could not be verified. Ask your administrator to fix the certificate; no security bypass is used.");
            }
            @Override
            public boolean onRenderProcessGone(WebView view, android.webkit.RenderProcessGoneDetail detail) {
                rendererStopped=true;showConnectionFailure("Android WebView stopped. Tap Retry to reopen the app. Update Android System WebView if this repeats.");return true;
            }
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if (trusted(uri)) return false;
                if ("https".equalsIgnoreCase(uri.getScheme()) || "http".equalsIgnoreCase(uri.getScheme())
                        || "tel".equalsIgnoreCase(uri.getScheme()) || "mailto".equalsIgnoreCase(uri.getScheme())) {
                    try {
                        startActivity(new Intent(Intent.ACTION_VIEW, uri));
                    } catch (ActivityNotFoundException exception) {
                        Toast.makeText(MainActivity.this, "No application can open this link.", Toast.LENGTH_SHORT).show();
                    }
                }
                return true;
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                if (request.isForMainFrame()) {
showConnectionFailure(needsOfficeRoute() ? "Office Wi-Fi or office VPN is required for this private server. Outside mobile data access needs the public HTTPS setup." : "Check your internet connection and the HRMS server address, then retry.");
                }
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                CookieManager.getInstance().flush();
                if(loadTimeout!=null)loadHandler.removeCallbacks(loadTimeout);
                progress.setVisibility(View.GONE);
                if(webView.getVisibility()==View.VISIBLE){
                    errorMessage.setVisibility(View.GONE);
                    loadHandler.postDelayed(() -> {if(trusted(Uri.parse(url)) && webView.getVisibility()==View.VISIBLE)view.evaluateJavascript("(function(){return document.body && document.body.innerText.trim().length > 0 ? 'ready' : 'empty';})()", value -> {if("\"empty\"".equals(value))showConnectionFailure("The server page is empty. Refresh the HRMS application and confirm the employee portal loads in Chrome.");});},3000);
                }
            }
        });
        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onGeolocationPermissionsShowPrompt(String origin, android.webkit.GeolocationPermissions.Callback callback) {
                Uri uri = Uri.parse(origin);
                if (!trusted(uri) || !("https".equalsIgnoreCase(uri.getScheme()) || "127.0.0.1".equals(uri.getHost()) || "localhost".equals(uri.getHost()))) { callback.invoke(origin, false, false); return; }
                finishLocation(false); locationCallback = callback; locationOrigin = origin;
                new android.app.AlertDialog.Builder(MainActivity.this)
                    .setTitle("Share location with HRMS?")
                    .setMessage("Your current location is used for the office punch / OD request you submit. No background tracking is enabled.")
                    .setNegativeButton("Not now", (d, w) -> finishLocation(false))
                    .setOnCancelListener(d -> finishLocation(false))
                    .setPositiveButton("Allow this request", (d, w) -> {
                        if (checkSelfPermission(android.Manifest.permission.ACCESS_FINE_LOCATION) == android.content.pm.PackageManager.PERMISSION_GRANTED) finishLocation(true);
                        else requestPermissions(new String[]{android.Manifest.permission.ACCESS_FINE_LOCATION, android.Manifest.permission.ACCESS_COARSE_LOCATION}, LOCATION_REQUEST);
                    }).show();
            }
            @Override public void onGeolocationPermissionsHidePrompt() { finishLocation(false); }

            @Override
            public void onProgressChanged(WebView view, int value) {
                progress.setProgress(value);
                progress.setVisibility(value == 100 ? View.GONE : View.VISIBLE);
            }

            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (!trusted(Uri.parse(view.getUrl() == null ? HOME : view.getUrl()))) return false;
                if (fileCallback != null) fileCallback.onReceiveValue(null);
                fileCallback = callback;
                try {
                    startActivityForResult(params.createIntent(), FILE_REQUEST);
                } catch (ActivityNotFoundException exception) {
                    fileCallback.onReceiveValue(null);
                    fileCallback = null;
                }
                return true;
            }
        });
        webView.setDownloadListener((url, userAgent, contentDisposition, mimeType, length) -> {
            Uri uri = Uri.parse(url);
            if (!trusted(uri)) return;
            DownloadManager.Request download = new DownloadManager.Request(uri);
            String cookie = CookieManager.getInstance().getCookie(url);
            if (cookie != null) download.addRequestHeader("Cookie", cookie);
            download.addRequestHeader("User-Agent", userAgent);
            download.setTitle("HRMS document");
            String filename = android.webkit.URLUtil.guessFileName(url, contentDisposition, mimeType);
            download.setDestinationInExternalFilesDir(this, Environment.DIRECTORY_DOWNLOADS, filename);
            download.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
            try {
                ((DownloadManager) getSystemService(DOWNLOAD_SERVICE)).enqueue(download);
                Toast.makeText(this, "Downloading document.", Toast.LENGTH_SHORT).show();
            } catch (RuntimeException exception) {
                Toast.makeText(this, "Download unavailable. Please retry.", Toast.LENGTH_SHORT).show();
            }
        });
        if (state == null) { loadHome(); }
        else if(webView.restoreState(state)==null)loadHome();
    }

    @Override
    protected void onSaveInstanceState(Bundle state) {
        webView.saveState(state);
        super.onSaveInstanceState(state);
    }

    @Override
    protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        if (request == FILE_REQUEST && fileCallback != null) {
            fileCallback.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(result, data));
            fileCallback = null;
        }
    }

    @Override
    public void onBackPressed() {
        if (webView.canGoBack()) webView.goBack();
        else super.onBackPressed();
    }

    @Override
    protected void onDestroy() {
        finishLocation(false);
        loadHandler.removeCallbacksAndMessages(null);
        if (fileCallback != null) fileCallback.onReceiveValue(null);
        webView.destroy();
        super.onDestroy();
    }
}
