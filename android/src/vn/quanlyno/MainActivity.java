package vn.quanlyno;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.text.InputType;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.Toast;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

/** Mở bản web trên Vercel trong app. Địa chỉ được hỏi một lần khi mở lần đầu. */
public class MainActivity extends Activity {
    private static final int PICK = 1, SAVE = 2;
    private WebView web;
    private ValueCallback<Uri[]> picker;
    private String pending;

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        web = new WebView(this);
        setContentView(web);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        web.addJavascriptInterface(new Bridge(), "AndroidApp");
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                Uri home = Uri.parse(url());
                if (home.getHost() != null && home.getHost().equals(r.getUrl().getHost()) && "https".equals(r.getUrl().getScheme())) return false;
                if (r.isForMainFrame()) try { startActivity(new Intent(Intent.ACTION_VIEW, r.getUrl())); } catch (Exception e) { /* không có app mở link */ }
                return true;
            }
            @Override public void onReceivedError(WebView v, WebResourceRequest r, WebResourceError e) {
                if (r.isForMainFrame()) { v.loadUrl("about:blank"); failed(); }
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
                if (picker != null) picker.onReceiveValue(null);
                picker = cb;
                Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*");
                try { startActivityForResult(i, PICK); } catch (Exception e) { picker = null; return false; }
                return true;
            }
        });
        if (url().isEmpty()) askUrl(); else web.loadUrl(url());
    }

    private String url() { return getPreferences(MODE_PRIVATE).getString("url", ""); }

    private void askUrl() {
        final EditText in = new EditText(this);
        in.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_URI);
        in.setHint("ten-app.vercel.app");
        in.setText(url());
        FrameLayout box = new FrameLayout(this);
        int pad = Math.round(22 * getResources().getDisplayMetrics().density);
        box.setPadding(pad, 0, pad, 0);
        box.addView(in);
        final AlertDialog d = new AlertDialog.Builder(this).setTitle("Địa chỉ app trên Vercel")
            .setMessage("Chỉ cần nhập một lần. Dữ liệu sẽ đồng bộ với địa chỉ này.")
            .setView(box).setCancelable(false).setPositiveButton("Mở", null).create();
        d.show();
        d.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener(v -> {
            String host = Uri.parse("https://" + in.getText().toString().trim().replaceFirst("(?i)^https?://", "")).getHost();
            if (host == null || !host.contains(".")) { in.setError("Địa chỉ chưa đúng"); return; }
            getPreferences(MODE_PRIVATE).edit().putString("url", "https://" + host + "/").apply();
            d.dismiss();
            web.loadUrl(url());
        });
    }

    private void failed() {
        if (isFinishing()) return;
        new AlertDialog.Builder(this).setTitle("Không mở được app").setMessage("Kiểm tra mạng hoặc địa chỉ:\n" + url()).setCancelable(false)
            .setPositiveButton("Thử lại", (d, w) -> web.loadUrl(url())).setNegativeButton("Đổi địa chỉ", (d, w) -> askUrl()).show();
    }

    /** WebView không tải được file blob, nên nút Sao lưu gọi qua đây. */
    private class Bridge {
        @JavascriptInterface public void save(final String name, final String text) {
            runOnUiThread(() -> {
                pending = text;
                Intent i = new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("application/json").putExtra(Intent.EXTRA_TITLE, name);
                try { startActivityForResult(i, SAVE); } catch (Exception e) { toast("Máy không có trình lưu file"); }
            });
        }
    }

    private void toast(String m) { Toast.makeText(this, m, Toast.LENGTH_LONG).show(); }

    @Override protected void onActivityResult(int req, int res, Intent data) {
        Uri u = res == RESULT_OK && data != null ? data.getData() : null;
        if (req == PICK && picker != null) { picker.onReceiveValue(u == null ? null : new Uri[]{u}); picker = null; }
        if (req == SAVE && u != null && pending != null) {
            try (OutputStream o = getContentResolver().openOutputStream(u, "wt")) {
                o.write(pending.getBytes(StandardCharsets.UTF_8));
                toast("Đã lưu bản sao lưu");
            } catch (Exception e) { toast("Không lưu được file"); }
        }
        if (req == SAVE) pending = null;
    }

    @Override public void onBackPressed() {
        web.evaluateJavascript("window.goBack?goBack():false", r -> { if (!"true".equals(r)) moveTaskToBack(true); });
    }
    @Override protected void onResume() { super.onResume(); web.onResume(); }
    @Override protected void onPause() { web.onPause(); super.onPause(); }
}
