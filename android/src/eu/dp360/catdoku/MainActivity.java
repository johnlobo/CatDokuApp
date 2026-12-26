package eu.dp360.catdoku;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

/**
 * CatDoku en su propia app: el juego se carga de la web, así que se actualiza
 * solo, pero corre dentro de este proceso y no en Chrome.
 */
public class MainActivity extends Activity {
    private static final String HOST = "catdoku.dp360.eu";
    private static final String HOME = "https://" + HOST + "/";

    // WebView no tiene navigator.share
    private static final String SHARE =
        "if (!navigator.share) navigator.share = async ({ title, text, url }) =>"
        + " CatDokuAndroid.share([text || title, url].filter(Boolean).join('\\n'))";

    private static final String OFFLINE =
        "<!doctype html><meta name=viewport content='width=device-width'>"
        + "<body style='margin:0;height:100vh;display:grid;place-content:center;justify-items:center;gap:20px;"
        + "background:#3b0937;color:#fff;font:18px sans-serif;text-align:center'>"
        + "<div>No hay conexión.<br>La primera vez hace falta internet.</div>"
        + "<button onclick='CatDokuAndroid.retry()' style='border:0;border-radius:16px;padding:14px 28px;"
        + "background:#ff0;font:bold 18px sans-serif'>Reintentar</button>";

    private WebView web;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        open(target(getIntent()));
    }

    private void open(String url) {
        web = new WebView(this);
        web.setBackgroundColor(getColor(R.color.fondo));
        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setTextZoom(100);
        web.addJavascriptInterface(new Bridge(), "CatDokuAndroid");
        web.setWebViewClient(new Client());
        setContentView(web);
        web.loadUrl(url);
    }

    /** Solo se abre la web del juego; de un enlace solo se aprovecha la sala. */
    private static String target(Intent intent) {
        Uri data = intent == null ? null : intent.getData();
        if (data == null || !isHome(data) || data.getEncodedFragment() == null) return HOME;
        return HOME + "#" + data.getEncodedFragment();
    }

    private static boolean isHome(Uri uri) {
        return "https".equals(uri.getScheme()) && HOST.equals(uri.getHost());
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        if (intent.getData() == null) return;
        // Se carga de cero: la app mira la sala del enlace al arrancar
        web.destroy();
        open(target(intent));
    }

    /** «Atrás» la deja en segundo plano: así no se pierde una partida sin querer. */
    @Override
    public void onBackPressed() {
        moveTaskToBack(true);
    }

    @Override
    protected void onPause() {
        web.onPause();
        super.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        web.onResume();
    }

    @Override
    protected void onDestroy() {
        web.destroy();
        super.onDestroy();
    }

    private class Client extends WebViewClient {
        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            return !isHome(request.getUrl()); // fuera del juego no se navega
        }

        @Override
        public void onPageFinished(WebView view, String url) {
            view.evaluateJavascript(SHARE, null);
        }

        @Override
        public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
            if (request.isForMainFrame()) view.loadDataWithBaseURL(null, OFFLINE, "text/html", "utf-8", null);
        }

        @Override
        public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
            view.destroy();
            open(HOME);
            return true;
        }
    }

    private class Bridge {
        @JavascriptInterface
        public void share(String text) {
            Intent send = new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, text);
            runOnUiThread(() -> startActivity(Intent.createChooser(send, null)));
        }

        @JavascriptInterface
        public int version() {
            try {
                return getPackageManager().getPackageInfo(getPackageName(), 0).versionCode;
            } catch (PackageManager.NameNotFoundException e) {
                throw new IllegalStateException(e);
            }
        }

        /** El APK nuevo se baja con el navegador, que es quien puede pedir permiso para instalarlo. */
        @JavascriptInterface
        public void update() {
            Intent view = new Intent(Intent.ACTION_VIEW, Uri.parse(HOME + "catdoku.apk"));
            runOnUiThread(() -> {
                try {
                    startActivity(view);
                } catch (ActivityNotFoundException e) {
                    Toast.makeText(MainActivity.this, "No hay navegador para descargarla", Toast.LENGTH_LONG).show();
                }
            });
        }

        @JavascriptInterface
        public void retry() {
            runOnUiThread(() -> web.loadUrl(HOME));
        }
    }
}
