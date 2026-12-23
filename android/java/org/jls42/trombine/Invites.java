package org.jls42.trombine;

import android.app.Activity;
import android.util.Log;
import android.webkit.CookieManager;
import android.widget.LinearLayout;
import android.widget.Switch;
import android.widget.TextView;
import android.widget.Toast;
import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * « Photos des invités », sous le choix de la télé. C'est le réglage du grand écran, avec le même nom : l'interrupteur le lit et
 * le change dans le programme, sans en garder de copie. La première fois, il est proposé allumé, et ne vaut qu'une fois la télé
 * choisie. Ensuite, il reste comme on l'a laissé.
 */
final class Invites {
    private static final String REGLAGE = "invites"; // voir lib/reglages/schema.mjs
    private static final String PROPOSE = "invites-proposes";
    private static final int DELAI = 5000;

    final LinearLayout ligne;

    private final Activity activite;
    private final Switch interrupteur;
    private boolean retenu; // ce que le programme a en mémoire
    private boolean dessine; // l'appli bouge l'interrupteur elle-même
    private boolean choisie; // une télé l'est

    /** @param nouvelle vrai quand on va choisir une télé : c'est là que les invités se proposent */
    Invites(Activity activite, boolean nouvelle) {
        this.activite = activite;
        interrupteur = new Switch(activite);
        interrupteur.setText("Photos des invités");
        interrupteur.setTextSize(16);
        interrupteur.setEnabled(false); // le temps de savoir où il en est
        interrupteur.setOnCheckedChangeListener((bouton, voulu) -> {
            if (!dessine) accorder();
        });
        ligne = presenter();
        boolean propose = nouvelle && !activite.getPreferences(Activity.MODE_PRIVATE).getBoolean(PROPOSE, false);
        demander(null, propose);
    }

    private LinearLayout presenter() {
        TextView aide = new TextView(activite);
        aide.setText("Un code s'affiche sur la télé : chacun le scanne avec son téléphone.");
        LinearLayout colonne = new LinearLayout(activite);
        colonne.setOrientation(LinearLayout.VERTICAL);
        int bord = Math.round(24 * activite.getResources().getDisplayMetrics().density);
        colonne.setPadding(bord, bord / 3, bord, 0);
        colonne.addView(interrupteur);
        colonne.addView(aide);
        return colonne;
    }

    /** La télé est choisie : ce que montre l'interrupteur vaut pour de bon. */
    void appliquer() {
        choisie = true;
        if (interrupteur.isEnabled()) accorder();
    }

    private void accorder() {
        activite.getPreferences(Activity.MODE_PRIVATE).edit().putBoolean(PROPOSE, true).apply();
        boolean voulu = interrupteur.isChecked();
        if (voulu == retenu) return;
        interrupteur.setEnabled(false);
        demander(voulu, false);
    }

    /**
     * Hors du fil qui dessine l'écran : Android y interdit le réseau, même « localhost ».
     *
     * @param voulu ce qu'il faut retenir, ou null pour seulement lire
     * @param propose montrer l'interrupteur allumé, quoi qu'on lise
     */
    private void demander(Boolean voulu, boolean propose) {
        new Thread(() -> {
            Page.attendreLeProgramme(); // « Télé » touché dès l'ouverture de l'appli
            try {
                JSONObject reponse = voulu == null ? parler(null).getJSONObject("valeurs")
                        : parler(new JSONObject().put("cle", REGLAGE).put("valeur", voulu.booleanValue()).toString());
                boolean lu = reponse.getBoolean(REGLAGE);
                activite.runOnUiThread(() -> montrer(lu, propose || lu));
            } catch (IOException | JSONException erreur) {
                Log.w("Trombine", "photos des invités : " + erreur);
                activite.runOnUiThread(this::avouer);
            }
        }, "invites").start();
    }

    private void montrer(boolean lu, boolean allume) {
        retenu = lu;
        dessine = true;
        interrupteur.setChecked(allume);
        dessine = false;
        interrupteur.setEnabled(true);
        if (choisie) accorder();
    }

    /** L'interrupteur reste bloqué : on ne sait plus ce qui vaut, et il ne doit pas prétendre le contraire. */
    private void avouer() {
        Toast.makeText(activite, "« Photos des invités » ne répond pas. Rouvre « Télé ».", Toast.LENGTH_LONG).show();
    }

    /** @param corps ce qui change, ou null pour seulement lire */
    private static JSONObject parler(String corps) throws IOException, JSONException {
        HttpURLConnection lien = (HttpURLConnection) new URL(Moteur.ADRESSE + "/api/ecran/reglages").openConnection();
        lien.setConnectTimeout(DELAI);
        lien.setReadTimeout(DELAI);
        lien.setRequestProperty("Cookie", CookieManager.getInstance().getCookie(Moteur.ADRESSE));
        lien.setRequestProperty("X-Trombine", "ecran");
        try {
            if (corps != null) {
                lien.setDoOutput(true);
                try (OutputStream sortie = lien.getOutputStream()) {
                    sortie.write(corps.getBytes(StandardCharsets.UTF_8));
                }
            }
            if (lien.getResponseCode() != HttpURLConnection.HTTP_OK) throw new IOException("réponse " + lien.getResponseCode());
            try (BufferedReader lignes = new BufferedReader(new InputStreamReader(lien.getInputStream(), StandardCharsets.UTF_8))) {
                return new JSONObject(lignes.readLine());
            }
        } finally {
            lien.disconnect();
        }
    }
}
