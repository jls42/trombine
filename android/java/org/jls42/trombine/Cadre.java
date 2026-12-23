package org.jls42.trombine;

import android.app.Activity;
import android.content.res.ColorStateList;
import android.graphics.drawable.GradientDrawable;
import android.os.Handler;
import android.os.Looper;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.webkit.WebView;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;

/** Autour des pages : trois boutons en bas, un mot d'attente, et de quoi sortir du diaporama. */
final class Cadre {
    private static final long DUREE_FERMER = 4000;

    final LinearLayout racine;
    private final Activity activite;
    private final FrameLayout scene;
    private final LinearLayout barre;
    private final TextView attente;
    private final TextView fermer;
    private final Handler fil = new Handler(Looper.getMainLooper());

    Cadre(Activity activite, Runnable photo, Runnable diaporama, Runnable tele) {
        this.activite = activite;
        racine = new LinearLayout(activite);
        racine.setOrientation(LinearLayout.VERTICAL);
        scene = new FrameLayout(activite) {
            @Override
            public boolean dispatchTouchEvent(MotionEvent toucher) {
                if (barre.getVisibility() == View.GONE) proposerDeFermer();
                return super.dispatchTouchEvent(toucher);
            }
        };
        barre = new LinearLayout(activite);
        barre.setBackgroundColor(activite.getColor(R.color.nuit_claire));
        bouton("Photo", R.drawable.ic_photo, photo);
        bouton("Diaporama", R.drawable.ic_diaporama, diaporama);
        bouton("Télé", R.drawable.ic_tele, tele);
        attente = texte("Un instant, Trombine se prépare…", 20);
        attente.setBackgroundColor(activite.getColor(R.color.nuit));
        scene.addView(attente, new FrameLayout.LayoutParams(-1, -1));
        fermer = texte("Fermer", 16);
        GradientDrawable fond = new GradientDrawable();
        fond.setColor(0xCC1C4438);
        fond.setCornerRadius(points(24));
        fermer.setBackground(fond);
        fermer.setOnClickListener(vue -> photo.run());
        FrameLayout.LayoutParams coin = new FrameLayout.LayoutParams(-2, -2, Gravity.TOP | Gravity.END);
        coin.setMargins(points(16), points(16), points(16), points(16));
        scene.addView(fermer, coin);
        Accueil.visible(fermer, false);
        racine.addView(scene, new LinearLayout.LayoutParams(-1, 0, 1));
        racine.addView(barre, new LinearLayout.LayoutParams(-1, -2));
    }

    private int points(int dp) {
        return Math.round(dp * activite.getResources().getDisplayMetrics().density);
    }

    private TextView texte(String mots, int taille) {
        TextView vue = new TextView(activite);
        vue.setText(mots);
        vue.setTextSize(taille);
        vue.setTextColor(activite.getColor(R.color.creme));
        vue.setGravity(Gravity.CENTER);
        vue.setPadding(points(24), points(12), points(24), points(12));
        return vue;
    }

    private TextView bouton(String nom, int dessin, Runnable action) {
        TextView vue = texte(nom, 14);
        vue.setPadding(0, points(10), 0, points(10));
        vue.setCompoundDrawablesWithIntrinsicBounds(0, dessin, 0, 0);
        vue.setCompoundDrawablePadding(points(4));
        vue.setClickable(true);
        vue.setFocusable(true);
        vue.setBackgroundResource(android.R.drawable.list_selector_background);
        vue.setBackgroundTintList(ColorStateList.valueOf(0));
        vue.setOnClickListener(v -> action.run());
        barre.addView(vue, new LinearLayout.LayoutParams(0, -2, 1));
        return vue;
    }

    void poser(WebView page) {
        scene.addView(page, 0, new FrameLayout.LayoutParams(-1, -1));
    }

    void enlever(WebView page) {
        scene.removeView(page);
    }

    void pret() {
        Accueil.visible(attente, false);
    }

    void dire(String souci) {
        attente.setText(souci);
        Accueil.visible(attente, true);
    }

    void montrer(WebView page) {
        page.bringToFront();
        attente.bringToFront();
        Accueil.visible(barre, true);
        Accueil.visible(fermer, false);
        activite.getWindow().getInsetsController().show(WindowInsets.Type.systemBars());
    }

    void montrerEnGrand(WebView page) {
        page.bringToFront();
        fermer.bringToFront();
        Accueil.visible(barre, false);
        WindowInsetsController barres = activite.getWindow().getInsetsController();
        barres.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
        barres.hide(WindowInsets.Type.systemBars());
    }

    private void proposerDeFermer() {
        Accueil.visible(fermer, true);
        fil.removeCallbacksAndMessages(null);
        fil.postDelayed(() -> Accueil.visible(fermer, false), DUREE_FERMER);
    }
}
