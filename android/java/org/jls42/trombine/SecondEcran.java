package org.jls42.trombine;

import android.app.Presentation;
import android.content.Context;
import android.hardware.display.DisplayManager;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;
import android.view.Display;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;

/**
 * Quand le téléphone est relié à une télé par « Diffuser l'écran » ou un câble, Android l'offre parfois comme second écran :
 * le diaporama y va tout seul, et le téléphone reste libre pour les photos. Sinon, la télé recopie le téléphone.
 */
final class SecondEcran implements DisplayManager.DisplayListener {
    /** Prévenu quand la scène change sur ce second écran : voir EcranVirtuel. */
    static volatile Runnable auChangement;

    private final Context contexte;
    private final DisplayManager ecrans;
    private Fenetre fenetre;

    SecondEcran(Context contexte) {
        this.contexte = contexte;
        this.ecrans = contexte.getSystemService(DisplayManager.class);
        ecrans.registerDisplayListener(this, new Handler(Looper.getMainLooper()));
        regarder();
    }

    private void regarder() {
        Display[] offerts = ecrans.getDisplays(DisplayManager.DISPLAY_CATEGORY_PRESENTATION);
        if (fenetre != null || offerts.length == 0) return;
        try {
            fenetre = new Fenetre(contexte, offerts[0]);
            fenetre.show();
        } catch (WindowManager.InvalidDisplayException | WindowManager.BadTokenException erreur) {
            Log.w("Trombine", "second écran refusé", erreur);
            fenetre = null;
        }
    }

    void fermer() {
        ecrans.unregisterDisplayListener(this);
        lacher();
    }

    private void lacher() {
        if (fenetre != null) fenetre.dismiss();
        fenetre = null;
    }

    @Override
    public void onDisplayAdded(int numero) {
        regarder();
    }

    @Override
    public void onDisplayRemoved(int numero) {
        if (fenetre == null || fenetre.getDisplay().getDisplayId() != numero) return;
        lacher();
        regarder();
    }

    @Override
    public void onDisplayChanged(int numero) {}

    /** Ce que la page appelle : voir public/ecran/appli.mjs. */
    private static final class Temoin {
        @JavascriptInterface
        public void changement() {
            Runnable suite = auChangement;
            if (suite != null) suite.run();
        }

        /** Vrai si ce second écran n'existe que pour être pris en photo : la page n'y écrit rien qui bouge. */
        @JavascriptInterface
        public boolean enImages() {
            return auChangement != null;
        }
    }

    private static final class Fenetre extends Presentation {
        private WebView page;

        Fenetre(Context contexte, Display ecran) {
            super(contexte, ecran);
        }

        @Override
        protected void onCreate(Bundle etat) {
            super.onCreate(etat);
            page = Page.creer(getContext(), null);
            page.addJavascriptInterface(new Temoin(), "appliTrombine");
            setContentView(page);
            Page.ouvrir(page, Moteur.ADRESSE + "/ecran#photos");
        }

        @Override
        protected void onStop() {
            super.onStop();
            page.destroy();
        }
    }
}
