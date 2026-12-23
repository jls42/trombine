package org.jls42.trombine;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * Ce que la télé dit d'elle-même.
 *
 * @param appli ce qu'elle montre ; null si elle est à son accueil
 * @param surNous faux si elle est éteinte, ou sur une autre entrée
 */
record Nouvelle(JSONObject appli, boolean surNous) {
    static final String LECTEUR = "CC1AD845"; // « Default Media Receiver », présent sur toutes les télés Cast

    static Nouvelle lire(JSONObject message) throws JSONException {
        JSONObject statut = message.getJSONObject("status");
        boolean surNous = statut.optBoolean("isActiveInput", true) && !statut.optBoolean("isStandBy", false);
        JSONArray applis = statut.optJSONArray("applications");
        JSONObject appli = applis == null ? null : applis.optJSONObject(0);
        boolean accueil = appli != null && appli.optBoolean("isIdleScreen");
        return new Nouvelle(accueil ? null : appli, surNous);
    }

    boolean accueil() {
        return appli == null;
    }

    boolean leNotre() {
        return appli != null && LECTEUR.equals(appli.optString("appId"));
    }

    boolean autreChose() {
        return !accueil() && !leNotre();
    }

    String session() throws JSONException {
        return appli.getString("sessionId");
    }

    String transport() throws JSONException {
        return appli.getString("transportId");
    }
}
