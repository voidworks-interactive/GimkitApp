package io.github.your_username.kitdeck;

import android.annotation.SuppressLint;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.os.Bundle;
import android.text.InputType;
import android.view.View;
import android.webkit.CookieManager;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebStorage;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.TextView;
import android.widget.Toast;

import androidx.activity.OnBackPressedCallback;
import androidx.appcompat.app.AlertDialog;
import androidx.appcompat.app.AppCompatActivity;

import com.google.android.material.button.MaterialButton;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

public class MainActivity extends AppCompatActivity {

    private static final String URL_JOIN = "https://www.gimkit.com/join";
    private static final String URL_HOST = "https://www.gimkit.com";
    private static final String PREFS_NAME = "kitdeck_prefs";
    private static final String KEY_BOOKMARKS = "bookmarks";
    private static final String KEY_RECENT_CODES = "recent_codes";
    private static final String KEY_TEXT_ZOOM = "text_zoom";

    private static final List<String> ALLOWED_HOSTS = Arrays.asList(
            "gimkit.com",
            "accounts.google.com",
            "clever.com",
            "appleid.apple.com",
            "login.microsoftonline.com"
    );

    private WebView webView;
    private ProgressBar loadingProgress;
    private LinearLayout offlineOverlay;
    private TextView offlineMessage;
    private SharedPreferences prefs;

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_main);

        prefs = getSharedPreferences(PREFS_NAME, MODE_PRIVATE);
        webView = findViewById(R.id.gimkitWebView);
        loadingProgress = findViewById(R.id.loadingProgress);
        offlineOverlay = findViewById(R.id.offlineOverlay);
        offlineMessage = findViewById(R.id.offlineMessage);

        MaterialButton menuPillBtn = findViewById(R.id.menuPillBtn);
        MaterialButton retryButton = findViewById(R.id.retryButton);

        configureWebView();

        menuPillBtn.setOnClickListener(v -> showKitDeckMenu());
        retryButton.setOnClickListener(v -> {
            offlineOverlay.setVisibility(View.GONE);
            webView.reload();
        });

        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                if (webView.canGoBack()) {
                    webView.goBack();
                } else {
                    finish();
                }
            }
        });

        if (savedInstanceState == null) {
            webView.loadUrl(URL_JOIN);
        } else {
            webView.restoreState(savedInstanceState);
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    private void configureWebView() {
        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setSupportMultipleWindows(false);
        settings.setJavaScriptCanOpenWindowsAutomatically(true);
        settings.setTextZoom(prefs.getInt(KEY_TEXT_ZOOM, 100));

        // Clean Chrome-like user agent so Google/Clever sign-ins work smoothly
        String ua = settings.getUserAgentString();
        settings.setUserAgentString(ua.replace("; wv", ""));

        CookieManager.getInstance().setAcceptCookie(true);
        CookieManager.getInstance().setAcceptThirdPartyCookies(webView, true);

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if (isAllowedHost(uri.getHost())) {
                    return false;
                }
                Intent intent = new Intent(Intent.ACTION_VIEW, uri);
                startActivity(intent);
                return true;
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                super.onPageFinished(view, url);
                loadingProgress.setVisibility(View.GONE);
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                super.onReceivedError(view, request, error);
                if (request.isForMainFrame()) {
                    loadingProgress.setVisibility(View.GONE);
                    offlineMessage.setText("Could not reach Gimkit (" + error.getDescription() + ").");
                    offlineOverlay.setVisibility(View.VISIBLE);
                }
            }
        });

        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onProgressChanged(WebView view, int newProgress) {
                if (newProgress < 100) {
                    loadingProgress.setVisibility(View.VISIBLE);
                    loadingProgress.setProgress(newProgress);
                } else {
                    loadingProgress.setVisibility(View.GONE);
                }
            }
        });
    }

    private boolean isAllowedHost(String host) {
        if (host == null) return false;
        for (String allowed : ALLOWED_HOSTS) {
            if (host.equals(allowed) || host.endsWith("." + allowed)) {
                return true;
            }
        }
        return false;
    }

    private void showKitDeckMenu() {
        String[] options = {
                "Join Game",
                "Host Game",
                "Quick Join by Code",
                "Bookmarks",
                "Save Current Page as Bookmark",
                "Reload Page",
                "Text Zoom (" + prefs.getInt(KEY_TEXT_ZOOM, 100) + "%)",
                "Reset Session & Cache"
        };

        new AlertDialog.Builder(this)
                .setTitle("KitDeck")
                .setItems(options, (dialog, which) -> {
                    switch (which) {
                        case 0:
                            loadUrl(URL_JOIN);
                            break;
                        case 1:
                            loadUrl(URL_HOST);
                            break;
                        case 2:
                            showQuickJoinDialog();
                            break;
                        case 3:
                            showBookmarksDialog();
                            break;
                        case 4:
                            saveCurrentBookmark();
                            break;
                        case 5:
                            offlineOverlay.setVisibility(View.GONE);
                            webView.reload();
                            break;
                        case 6:
                            showZoomDialog();
                            break;
                        case 7:
                            resetSession();
                            break;
                    }
                })
                .show();
    }

    private void loadUrl(String url) {
        offlineOverlay.setVisibility(View.GONE);
        webView.loadUrl(url);
    }

    private void showQuickJoinDialog() {
        EditText input = new EditText(this);
        input.setHint("Enter game code (e.g. 123456)");
        input.setInputType(InputType.TYPE_CLASS_NUMBER);
        int pad = (int) (18 * getResources().getDisplayMetrics().density);

        LinearLayout container = new LinearLayout(this);
        container.setOrientation(LinearLayout.VERTICAL);
        container.setPadding(pad, pad / 2, pad, 0);
        container.addView(input);

        List<String> recent = getRecentCodes();
        AlertDialog.Builder builder = new AlertDialog.Builder(this)
                .setTitle("Quick Join by Code")
                .setView(container)
                .setPositiveButton("Join", (d, w) -> joinWithCode(input.getText().toString()))
                .setNegativeButton("Cancel", null);

        if (!recent.isEmpty()) {
            builder.setNeutralButton("Recent (" + recent.get(0) + ")", (d, w) -> joinWithCode(recent.get(0)));
        }
        builder.show();
    }

    private void joinWithCode(String rawCode) {
        String clean = rawCode.replaceAll("[^a-zA-Z0-9]", "");
        if (clean.isEmpty()) return;
        addRecentCode(clean);
        loadUrl(URL_JOIN + "?gc=" + Uri.encode(clean));
    }

    private List<String> getRecentCodes() {
        List<String> list = new ArrayList<>();
        try {
            JSONArray arr = new JSONArray(prefs.getString(KEY_RECENT_CODES, "[]"));
            for (int i = 0; i < arr.length(); i++) {
                list.add(arr.getString(i));
            }
        } catch (Exception ignored) {}
        return list;
    }

    private void addRecentCode(String code) {
        List<String> codes = getRecentCodes();
        codes.remove(code);
        codes.add(0, code);
        if (codes.size() > 6) codes = codes.subList(0, 6);
        prefs.edit().putString(KEY_RECENT_CODES, new JSONArray(codes).toString()).apply();
    }

    private void saveCurrentBookmark() {
        String url = webView.getUrl();
        if (url == null || !url.startsWith("https://")) return;
        String title = webView.getTitle();
        if (title == null || title.trim().isEmpty()) title = url;

        try {
            JSONArray arr = new JSONArray(prefs.getString(KEY_BOOKMARKS, "[]"));
            JSONArray next = new JSONArray();
            JSONObject item = new JSONObject();
            item.put("title", title.trim());
            item.put("url", url);
            next.put(item);
            for (int i = 0; i < arr.length() && next.length() < 15; i++) {
                JSONObject existing = arr.getJSONObject(i);
                if (!url.equals(existing.optString("url"))) {
                    next.put(existing);
                }
            }
            prefs.edit().putString(KEY_BOOKMARKS, next.toString()).apply();
            Toast.makeText(this, "Bookmarked: " + title, Toast.LENGTH_SHORT).show();
        } catch (Exception ignored) {}
    }

    private void showBookmarksDialog() {
        try {
            JSONArray arr = new JSONArray(prefs.getString(KEY_BOOKMARKS, "[]"));
            if (arr.length() == 0) {
                Toast.makeText(this, "No bookmarks saved yet.", Toast.LENGTH_SHORT).show();
                return;
            }
            String[] titles = new String[arr.length()];
            String[] urls = new String[arr.length()];
            for (int i = 0; i < arr.length(); i++) {
                JSONObject obj = arr.getJSONObject(i);
                titles[i] = obj.optString("title", "Saved Kit");
                urls[i] = obj.optString("url", URL_JOIN);
            }
            new AlertDialog.Builder(this)
                    .setTitle("Bookmarks")
                    .setItems(titles, (d, idx) -> loadUrl(urls[idx]))
                    .setNegativeButton("Close", null)
                    .show();
        } catch (Exception ignored) {}
    }

    private void showZoomDialog() {
        String[] labels = {"85%", "100% (Default)", "115%", "130%"};
        int[] values = {85, 100, 115, 130};
        new AlertDialog.Builder(this)
                .setTitle("Text Zoom")
                .setItems(labels, (d, idx) -> {
                    prefs.edit().putInt(KEY_TEXT_ZOOM, values[idx]).apply();
                    webView.getSettings().setTextZoom(values[idx]);
                })
                .show();
    }

    private void resetSession() {
        CookieManager.getInstance().removeAllCookies(null);
        CookieManager.getInstance().flush();
        WebStorage.getInstance().deleteAllData();
        webView.clearCache(true);
        loadUrl(URL_JOIN);
        Toast.makeText(this, "Session & cache cleared", Toast.LENGTH_SHORT).show();
    }

    @Override
    protected void onSaveInstanceState(Bundle outState) {
        super.onSaveInstanceState(outState);
        webView.saveState(outState);
    }
}
