package org.jls42.trombine;

import android.app.Activity;
import android.util.Log;
import android.view.View;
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
 * le change dans le programme, sans en garder de copie. Allumé la première fois, il reste ensuite comme on l'a laissé.
 */
final class Invites {
    private static final String REGLAGE = "invites"; // voir lib/reglages/schema.mjs
    private static final String PROPOSE = "invites-proposes";
    private static final int DELAI = 5000;

    private final Activity activite;
    private final Switch interrupteur;
    private boolean retenu; // ce que le programme a en mémoire

    private Invites(Activity activite) {
        this.activite = activite;
        interrupteur = new Switch(activite);
        interrupteur.setText("Photos des invités");
        interrupteur.setTextSize(16);
        interrupteur.setEnabled(false); // le temps de savoir où il en est
        interrupteur.setOnCheckedChangeListener((bouton, voulu) -> {
            if (voulu != retenu) changer(voulu);
        });
    }

    static View ligne(Activity activite) {
        Invites invites = new Invites(activite);
        TextView aide = new TextView(activite);
        aide.setText("Un code s'affiche sur la télé : chacun le scanne avec son téléphone.");
        LinearLayout ligne = new LinearLayout(activite);
        ligne.setOrientation(LinearLayout.VERTICAL);
        int bord = Math.round(24 * activite.getResources().getDisplayMetrics().density);
        ligne.setPadding(bord, bord / 3, bord, 0);
        ligne.addView(invites.interrupteur);
        ligne.addView(aide);
        invites.decouvrir();
        return ligne;
    }

    private void decouvrir() {
        boolean propose = activite.getPreferences(Activity.MODE_PRIVATE).getBoolean(PROPOSE, false);
        if (propose) enCoulisse(() -> demander(null).getJSONObject("valeurs"));
        else changer(true);
    }

    private void changer(boolean voulu) {
        interrupteur.setEnabled(false);
        enCoulisse(() -> {
            JSONObject valeurs = demander(new JSONObject().put("cle", REGLAGE).put("valeur", voulu).toString());
            activite.getPreferences(Activity.MODE_PRIVATE).edit().putBoolean(PROPOSE, true).apply();
            return valeurs;
        });
    }

    private interface Demande {
        JSONObject faire() throws IOException, JSONException;
    }

    /** Android interdit le réseau, même « localhost », au fil qui dessine l'écran. */
    private void enCoulisse(Demande demande) {
        new Thread(() -> {
            Page.attendreLeProgramme(); // « Télé » touché dès l'ouverture de l'appli
            try {
                boolean valeur = demande.faire().getBoolean(REGLAGE);
                activite.runOnUiThread(() -> montrer(valeur));
            } catch (IOException | JSONException erreur) {
                Log.w("Trombine", "photos des invités : " + erreur);
                activite.runOnUiThread(this::avouer);
            }
        }, "invites").start();
    }

    private void montrer(boolean valeur) {
        retenu = valeur;
        interrupteur.setChecked(valeur);
        interrupteur.setEnabled(true);
    }

    private void avouer() {
        montrer(retenu);
        Toast.makeText(activite, "« Photos des invités » n'a pas pu changer. Réessaie.", Toast.LENGTH_LONG).show();
    }

    /** @param corps ce qui change, ou null pour seulement lire */
    private static JSONObject demander(String corps) throws IOException, JSONException {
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
