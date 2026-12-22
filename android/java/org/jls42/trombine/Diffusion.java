package org.jls42.trombine;

import android.content.Context;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.util.Log;
import java.io.IOException;
import java.net.InetAddress;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * Envoie le diaporama à une télé « Google Cast », image par image, avec le lecteur que toutes ont déjà. La télé vient chercher
 * chaque image ici, par le Wi-Fi. Le téléphone reste libre pour les photos.
 */
final class Diffusion implements AutoCloseable {
    enum Etat { CONNEXION, MARCHE, PERDUE }

    private static final String LECTEUR = "CC1AD845"; // « Default Media Receiver », présent sur toutes les télés Cast
    private static final long POULS = 5000;
    private static final long REPOS = 3000; // avant de rappeler une télé qui a raccroché
    private static final int ESSAIS = 40;
    private static final long ABSENCE = 8000; // un lecteur qui redémarre disparaît un instant
    private static final long RAPPEL = 120000; // sans nouvelle image, la télé finirait par revenir à son accueil

    final Teles.Tele tele;
    volatile Etat etat = Etat.CONNEXION;

    private final Handler fil = new Handler(Looper.getMainLooper());
    private final Vitrine vitrine;
    private final EcranVirtuel ecran;
    private volatile Canal canal;
    private volatile String lecteur; // où parler au lecteur, une fois ouvert
    private volatile String session;
    private volatile byte[] derniere;
    private volatile boolean arret;
    private volatile long montree; // quand la télé a reçu sa dernière image
    private long disparu; // quand la télé a fermé notre lecteur ; 0 tant qu'il est là

    Diffusion(Context contexte, Teles.Tele tele) throws IOException {
        this.tele = tele;
        vitrine = new Vitrine(InetAddress.getByName(tele.adresse()));
        ecran = new EcranVirtuel(contexte, this::recevoir);
        new Thread(this::tenir, "diffusion").start();
        fil.postDelayed(this::rappeler, RAPPEL);
    }

    /** Tant qu'on ne l'arrête pas, retrouve la télé après une coupure. */
    private void tenir() {
        for (int essai = 0; !arret && essai < ESSAIS; essai++) {
            try (Canal ouvert = new Canal(tele.adresse(), tele.port())) {
                canal = ouvert;
                ouvrirLeLecteur(ouvert);
                ecouter(ouvert);
            } catch (IOException | JSONException erreur) {
                Log.w("Trombine", "télé : " + erreur);
                if (etat == Etat.MARCHE) essai = 0; // elle marchait : on lui laisse toutes ses chances
            }
            canal = null;
            lecteur = null;
            disparu = 0;
            if (arret) break;
            etat = Etat.CONNEXION;
            attendre();
        }
        etat = Etat.PERDUE;
        fil.post(ecran::close); // plus personne ne le regarde
    }

    private void ouvrirLeLecteur(Canal ouvert) throws IOException, JSONException {
        ouvert.dire(Canal.TELE, Canal.LIEN, new JSONObject().put("type", "CONNECT").put("origin", new JSONObject()));
        ouvert.dire(Canal.TELE, Canal.RECEPTEUR, new JSONObject().put("type", "LAUNCH").put("appId", LECTEUR));
        new Thread(() -> battre(ouvert), "pouls").start();
    }

    private void battre(Canal ouvert) {
        try {
            while (canal == ouvert) {
                ouvert.dire(Canal.TELE, Canal.POULS, new JSONObject().put("type", "PING"));
                Thread.sleep(POULS);
            }
        } catch (IOException | JSONException | InterruptedException fini) {
            ouvert.close();
        }
    }

    private void ecouter(Canal ouvert) throws IOException, JSONException {
        while (!arret) {
            Canal.Message message = ouvert.entendre();
            String type = message.corps().optString("type");
            if ("PING".equals(type)) ouvert.dire(Canal.TELE, Canal.POULS, new JSONObject().put("type", "PONG"));
            else if ("RECEIVER_STATUS".equals(type)) suivreLeLecteur(ouvert, message.corps());
            else if ("LAUNCH_ERROR".equals(type)) throw new IOException("la télé refuse d'ouvrir son lecteur");
            else if ("CLOSE".equals(type)) throw new IOException("la télé est passée à autre chose");
            else if (disparu > 0 && SystemClock.elapsedRealtime() - disparu > ABSENCE) arret = true;
            else if (type.startsWith("LOAD_") || type.startsWith("INVALID")) Log.w("Trombine", "télé : image refusée, " + message.corps());
        }
    }

    /**
     * La télé dit quelle appli elle montre. Quelqu'un a pris sa télécommande, ouvert autre chose ou éteint : on n'insiste pas,
     * la rappeler la rallumerait.
     */
    private void suivreLeLecteur(Canal ouvert, JSONObject nouvelle) throws IOException, JSONException {
        JSONArray applis = nouvelle.getJSONObject("status").optJSONArray("applications");
        JSONObject appli = applis == null || applis.length() == 0 ? null : applis.getJSONObject(0);
        if (appli != null && appli.optBoolean("isIdleScreen")) appli = null; // son écran d'accueil
        boolean leNotre = appli != null && LECTEUR.equals(appli.optString("appId"));
        if (lecteur != null && appli != null && !leNotre) {
            arret = true;
            return;
        }
        if (lecteur != null && appli == null) {
            lecteur = null;
            etat = Etat.CONNEXION;
            disparu = SystemClock.elapsedRealtime();
        }
        if (!leNotre || appli.getString("transportId").equals(lecteur)) return;
        disparu = 0;
        ouvert.dire(appli.getString("transportId"), Canal.LIEN, new JSONObject().put("type", "CONNECT").put("origin", new JSONObject()));
        session = appli.getString("sessionId");
        lecteur = appli.getString("transportId");
        etat = Etat.MARCHE;
        montrer();
    }

    private void recevoir(byte[] jpeg) {
        derniere = jpeg;
        new Thread(this::montrer, "image").start();
    }

    private void montrer() {
        Canal ouvert = canal;
        String ou = lecteur;
        byte[] jpeg = derniere;
        if (ouvert == null || ou == null || jpeg == null) return;
        montree = SystemClock.elapsedRealtime();
        try {
            String adresse = vitrine.poser(jpeg, ouvert.monAdresse());
            JSONObject media = new JSONObject().put("contentId", adresse).put("contentType", "image/jpeg").put("streamType", "NONE");
            ouvert.dire(ou, Canal.MEDIA, new JSONObject().put("type", "LOAD").put("sessionId", session).put("autoplay", true).put("media", media));
        } catch (IOException | JSONException erreur) {
            ouvert.close(); // tenir() la rappellera, et remontrera cette image
        }
    }

    private void rappeler() {
        if (arret) return;
        if (SystemClock.elapsedRealtime() - montree >= RAPPEL) new Thread(this::montrer, "rappel").start();
        fil.postDelayed(this::rappeler, RAPPEL / 4);
    }

    private static void attendre() {
        try {
            Thread.sleep(REPOS);
        } catch (InterruptedException erreur) {
            Thread.currentThread().interrupt();
        }
    }

    /** Rend la télé : elle revient à son accueil. */
    @Override
    public void close() {
        arret = true;
        fil.removeCallbacksAndMessages(null);
        ecran.close();
        Canal ouvert = canal;
        String laquelle = session;
        new Thread(() -> {
            try {
                if (ouvert != null && laquelle != null)
                    ouvert.dire(Canal.TELE, Canal.RECEPTEUR, new JSONObject().put("type", "STOP").put("sessionId", laquelle));
            } catch (IOException | JSONException deja) {
                Log.i("Trombine", "télé déjà partie");
            }
            if (ouvert != null) ouvert.close();
            vitrine.close();
        }, "fin-diffusion").start();
    }
}
