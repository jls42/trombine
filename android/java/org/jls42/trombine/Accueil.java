package org.jls42.trombine;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.Intent;
import android.content.pm.ActivityInfo;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.View;
import android.view.WindowManager;
import android.webkit.WebView;
import android.widget.FrameLayout;
import android.widget.Toast;
import java.io.File;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import org.json.JSONException;
import org.json.JSONObject;

/** L'appli : la page des photos, le diaporama, et la télé. Tout le reste est dans le programme. */
public final class Accueil extends Activity {
    private static final long SURVEILLANCE = 500;

    private final Handler fil = new Handler(Looper.getMainLooper());
    private Appareil appareil;
    private Cadre cadre;
    private Tele tele;
    private WebView photos;
    private WebView diaporama;

    @Override
    protected void onCreate(Bundle etat) {
        super.onCreate(etat);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        Moteur.pret = Moteur.pret && !Moteur.quitte;
        Moteur.quitte = false; // Android garde parfois l'appli en mémoire après « Quitter »
        startForegroundService(new Intent(this, Moteur.class));
        appareil = new Appareil(this);
        tele = new Tele(this, this::montrerDiaporama);
        cadre = new Cadre(this, this::montrerPhotos, this::montrerDiaporama, tele::proposer);
        setContentView(cadre.racine);
        ouvrirPhotos();
        surveiller();
    }

    @Override
    protected void onStart() {
        super.onStart();
        Moteur.tenir();
    }

    private void surveiller() {
        if (Moteur.quitte) {
            finishAndRemoveTask();
            return;
        }
        if (Moteur.souci != null) cadre.dire(Moteur.souci);
        tele.surveiller();
        fil.postDelayed(this::surveiller, SURVEILLANCE);
    }

    /** L'adresse porte le code du téléphone principal : le programme l'écrit dès qu'il est prêt. */
    private void ouvrirPhotos() {
        photos = Page.creer(this, this::refaire);
        photos.setWebChromeClient(appareil);
        photos.setDownloadListener((adresse, agent, disposition, type, taille) ->
                Toast.makeText(this, "Envoyée, ta photo va dans la galerie, album « Trombine ».", Toast.LENGTH_LONG).show());
        cadre.poser(photos);
        WebView page = photos;
        new Thread(() -> {
            Page.attendreLeProgramme();
            String adresse = Moteur.ADRESSE + "/t/" + code() + "/";
            fil.post(() -> {
                if (Moteur.souci != null) return;
                page.loadUrl(adresse);
                cadre.pret();
            });
        }, "ouverture").start();
    }

    private String code() {
        try {
            File reglages = new File(Moteur.soiree(this), "reglages.json");
            return new JSONObject(new String(Files.readAllBytes(reglages.toPath()), StandardCharsets.UTF_8)).getString("code");
        } catch (IOException | JSONException erreur) {
            Page.dormir(); // il vient de naître
            return code();
        }
    }

    private void refaire(WebView morte) {
        cadre.enlever(morte);
        morte.destroy();
        if (morte == photos) ouvrirPhotos();
        else if (morte == diaporama) diaporama = null;
        montrerPhotos();
    }

    private void montrerPhotos() {
        cadre.montrer(photos);
        setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED);
        if (diaporama == null) return;
        cadre.enlever(diaporama); // il redessine sans cesse : inutile de l'user en cachette
        diaporama.destroy();
        diaporama = null;
    }

    private void montrerDiaporama() {
        if (diaporama == null) {
            diaporama = Page.creer(this, this::refaire);
            cadre.poser(diaporama);
            Page.ouvrir(diaporama, Moteur.ADRESSE + "/ecran#photos");
        }
        cadre.montrerEnGrand(diaporama);
        setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE);
    }

    @Override
    protected void onActivityResult(int numero, int code, Intent donnees) {
        appareil.resultat(numero, code, donnees);
    }

    @Override
    public void onRequestPermissionsResult(int numero, String[] demandes, int[] reponses) {
        appareil.permission(numero);
    }

    @Override
    public void onBackPressed() {
        if (diaporama != null) montrerPhotos();
        else if (photos.canGoBack()) photos.goBack();
        else demanderLaFin();
    }

    private void demanderLaFin() {
        new AlertDialog.Builder(this).setTitle("Quitter Trombine ?")
                .setMessage("Les photos restent dans la galerie du téléphone, album « Trombine ».")
                .setPositiveButton("Quitter", (boite, choix) -> {
                    stopService(new Intent(this, Moteur.class));
                    finishAndRemoveTask();
                })
                .setNegativeButton("Rester", null).show();
    }

    @Override
    protected void onDestroy() {
        fil.removeCallbacksAndMessages(null);
        super.onDestroy();
    }

    @Override
    public void onWindowFocusChanged(boolean devant) {
        super.onWindowFocusChanged(devant);
        if (devant && diaporama != null) cadre.montrerEnGrand(diaporama); // Android remet ses barres après une boîte
    }

    static void visible(View vue, boolean oui) {
        vue.setVisibility(oui ? View.VISIBLE : View.GONE);
    }
}
