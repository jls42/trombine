package org.jls42.trombine;

import android.annotation.SuppressLint;
import android.content.Context;
import android.graphics.Color;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;
import android.webkit.ConsoleMessage;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

/** Une page de Trombine, servie par le programme de ce téléphone. Elle ne peut aller nulle part ailleurs. */
final class Page {
    private static final long ATTENTE = 250;
    private static final Handler FIL = new Handler(Looper.getMainLooper());

    private Page() {}

    interface Perdue {
        /** Android a fermé la page, faute de mémoire : cette vue ne sert plus à rien. */
        void refaire(WebView morte);
    }

    @SuppressLint("SetJavaScriptEnabled")
    static WebView creer(Context contexte, Perdue perdue) {
        WebView page = new WebView(contexte);
        page.setBackgroundColor(Color.rgb(0x0e, 0x2a, 0x23));
        WebSettings reglages = page.getSettings();
        reglages.setJavaScriptEnabled(true);
        reglages.setDomStorageEnabled(true);
        reglages.setMediaPlaybackRequiresUserGesture(false);
        reglages.setAllowFileAccess(false);
        reglages.setTextZoom(100);
        page.setWebViewClient(new Client(perdue));
        page.setWebChromeClient(new Console());
        return page;
    }

    static void ouvrir(WebView page, String adresse) {
        new Thread(() -> {
            attendreLeProgramme();
            if (Moteur.souci == null) FIL.post(() -> page.loadUrl(adresse));
        }, "attente").start();
    }

    /** Au premier lancement, il se déballe d'abord. À ne pas appeler depuis le fil qui dessine l'écran. */
    static void attendreLeProgramme() {
        while (!Moteur.pret && Moteur.souci == null && !Moteur.quitte) dormir();
    }

    static void dormir() {
        try {
            Thread.sleep(ATTENTE);
        } catch (InterruptedException erreur) {
            Thread.currentThread().interrupt();
        }
    }

    static class Console extends WebChromeClient {
        @Override
        public boolean onConsoleMessage(ConsoleMessage message) {
            Log.i("Trombine", "page : " + message.message() + " (" + message.sourceId() + ":" + message.lineNumber() + ")");
            return true;
        }
    }

    private static final class Client extends WebViewClient {
        private final Perdue perdue;

        Client(Perdue perdue) {
            this.perdue = perdue;
        }

        @Override
        public boolean shouldOverrideUrlLoading(WebView page, WebResourceRequest demande) {
            Uri cible = demande.getUrl();
            return !("http".equals(cible.getScheme()) && "localhost".equals(cible.getHost()) && cible.getPort() == Moteur.PORT);
        }

        @Override
        public void onReceivedError(WebView page, WebResourceRequest demande, WebResourceError erreur) {
            if (demande.isForMainFrame()) ouvrir(page, demande.getUrl().toString()); // le programme redémarre
        }

        @Override
        public boolean onRenderProcessGone(WebView page, RenderProcessGoneDetail detail) {
            Log.w("Trombine", "page fermée par Android, plantage : " + detail.didCrash());
            if (perdue != null) perdue.refaire(page);
            return true;
        }
    }
}
