package org.jls42.trombine;

import android.content.Context;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.util.Log;
import java.io.IOException;
import java.net.InetAddress;
import java.time.LocalTime;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * Envoie le diaporama à une télé « Google Cast », image par image, avec le lecteur que toutes ont déjà. La télé vient chercher
 * chaque image ici, par le Wi-Fi. Le téléphone reste libre pour les photos.
 */
final class Diffusion implements AutoCloseable {
    enum Etat { CONNEXION, MARCHE, PERDUE }

    /** Ce qu'on fait de la prochaine nouvelle de la télé : voir où elle en est, attendre qu'elle ferme le lecteur, ou le suivre. */
    private enum Etape { REGARDER, FERMER, SUIVRE }

    private static final long POULS = 5000;
    private static final long REPOS = 3000; // avant de rappeler une télé qui a raccroché
    private static final int ESSAIS = 40;
    private static final long ABSENCE = 8000; // un lecteur qui redémarre disparaît un instant
    private static final long RAPPEL = 120000; // sans nouvelle image, la télé finirait par revenir à son accueil
    private static final long RONDE = 30000;
    // Une Chromecast avec Google TV met son économiseur d'écran 10 minutes après l'ouverture du lecteur, quelles que soient les
    // images reçues : on le rouvre avant. Voir https://issuetracker.google.com/issues/282046056
    private static final long RENOUVEAU = 8 * 60000;
    // Rouvrir laisse la télé quelques secondes sans image. Le compte à rebours de minuit n'a droit qu'à une fois : on rouvre dans
    // les minutes d'avant, puis plus du tout avant la fin des vœux.
    private static final LocalTime BIENTOT_MINUIT = LocalTime.of(23, 55);
    private static final LocalTime AVANT_MINUIT = LocalTime.of(23, 58, 20);
    private static final LocalTime APRES_MINUIT = LocalTime.of(0, 1, 30);
    private static final long OUVERTURE = 30000; // une télé qui n'ouvre pas le lecteur : on refait tout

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
    private volatile long disparu; // quand la télé a fermé notre lecteur ; 0 tant qu'il est là
    private volatile Etape etape = Etape.REGARDER;
    private volatile long attente; // depuis quand on attend que le lecteur s'ouvre
    private volatile long ouvert; // quand ce lecteur-ci s'est ouvert ; 0 avant la première fois
    private volatile boolean regardee = true; // faux si quelqu'un a mis la télé sur une autre entrée
    private boolean dejaRegardee; // elle l'a dit au moins une fois : certaines télés répondent toujours non

    Diffusion(Context contexte, Teles.Tele tele) throws IOException {
        this.tele = tele;
        vitrine = new Vitrine(InetAddress.getByName(tele.adresse()));
        ecran = new EcranVirtuel(contexte, this::recevoir);
        new Thread(this::tenir, "diffusion").start();
        fil.postDelayed(this::veiller, RONDE);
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
            etape = Etape.REGARDER;
            if (arret) break;
            etat = Etat.CONNEXION;
            attendre();
        }
        etat = Etat.PERDUE;
        fil.post(ecran::close); // plus personne ne le regarde
    }

    private void ouvrirLeLecteur(Canal ouvert) throws IOException, JSONException {
        attente = SystemClock.elapsedRealtime();
        ouvert.dire(Canal.TELE, Canal.LIEN, new JSONObject().put("type", "CONNECT").put("origin", new JSONObject()));
        ouvert.dire(Canal.TELE, Canal.RECEPTEUR, new JSONObject().put("type", "GET_STATUS"));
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
            switch (type) {
                case "PING" -> ouvert.dire(Canal.TELE, Canal.POULS, new JSONObject().put("type", "PONG"));
                case "RECEIVER_STATUS" -> suivreLeLecteur(ouvert, Nouvelle.lire(message.corps()));
                case "LAUNCH_ERROR" -> throw new IOException("la télé refuse d'ouvrir son lecteur");
                default -> remarquer(type, message.corps());
            }
        }
    }

    private void remarquer(String type, JSONObject corps) throws IOException {
        if ("CLOSE".equals(type) && lecteur != null) throw new IOException("la télé est passée à autre chose");
        if (disparu > 0 && SystemClock.elapsedRealtime() - disparu > ABSENCE) arret = true;
        else if (type.startsWith("LOAD_") || type.startsWith("INVALID")) Log.w("Trombine", "télé : image refusée, " + corps);
    }

    /**
     * La télé dit quelle appli elle montre. Quelqu'un a pris sa télécommande, ouvert autre chose ou éteint : on n'insiste pas,
     * la rappeler la rallumerait.
     */
    private void suivreLeLecteur(Canal ouvert, Nouvelle nouvelle) throws IOException, JSONException {
        dejaRegardee |= nouvelle.surNous();
        regardee = nouvelle.surNous() || !dejaRegardee;
        if (etape != Etape.SUIVRE) preparer(ouvert, nouvelle);
        else if (nouvelle.leNotre()) rejoindre(ouvert, nouvelle);
        else if (lecteur != null) quitter(nouvelle);
    }

    private void quitter(Nouvelle nouvelle) {
        if (nouvelle.autreChose()) {
            arret = true;
            return;
        }
        lecteur = null;
        etat = Etat.CONNEXION;
        disparu = SystemClock.elapsedRealtime();
    }

    private void rejoindre(Canal ouvert, Nouvelle nouvelle) throws IOException, JSONException {
        String transport = nouvelle.transport();
        if (transport.equals(lecteur)) return;
        disparu = 0;
        ouvert.dire(transport, Canal.LIEN, new JSONObject().put("type", "CONNECT").put("origin", new JSONObject()));
        // Après une coupure du Wi-Fi, on retrouve le même lecteur : il n'a pas rajeuni.
        if (!nouvelle.session().equals(session)) this.ouvert = SystemClock.elapsedRealtime();
        session = nouvelle.session();
        lecteur = transport;
        etat = Etat.MARCHE;
        montrer();
    }

    /** Ouvre le lecteur. S'il l'est depuis une autre fois, il dort peut-être déjà sous l'économiseur : on le ferme d'abord. */
    private void preparer(Canal ouvert, Nouvelle nouvelle) throws IOException, JSONException {
        boolean connu = this.ouvert > 0;
        if (nouvelle.leNotre() && etape == Etape.FERMER) return; // il se ferme
        if (nouvelle.leNotre() && !connu) {
            fermer(ouvert, nouvelle.session());
            return;
        }
        if (connu && nouvelle.autreChose()) {
            arret = true; // quelqu'un a choisi autre chose entre-temps
            return;
        }
        etape = Etape.SUIVRE;
        ouvert.dire(Canal.TELE, Canal.RECEPTEUR, new JSONObject().put("type", "LAUNCH").put("appId", Nouvelle.LECTEUR));
    }

    private void fermer(Canal ouvert, String laquelle) throws IOException, JSONException {
        etape = Etape.FERMER;
        attente = SystemClock.elapsedRealtime();
        lecteur = null;
        ouvert.dire(Canal.TELE, Canal.RECEPTEUR, new JSONObject().put("type", "STOP").put("sessionId", laquelle));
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

    /** Toutes les demi-minutes : la télé a-t-elle besoin d'un rappel, ou d'un lecteur neuf ? */
    private void veiller() {
        if (arret) return;
        long maintenant = SystemClock.elapsedRealtime();
        Canal actuel = canal;
        if (actuel != null && tarde(maintenant)) actuel.close();
        else if (actuel != null && vieillit(maintenant)) enCoulisse(() -> fermer(actuel, session));
        else if (maintenant - montree >= RAPPEL) enCoulisse(this::montrer);
        fil.postDelayed(this::veiller, RONDE);
    }

    private boolean tarde(long maintenant) {
        return lecteur == null && disparu == 0 && maintenant - attente > OUVERTURE;
    }

    /** Télé éteinte ou sur une autre entrée : rouvrir le lecteur la ramènerait ici, au milieu d'un film. */
    private boolean vieillit(long maintenant) {
        return lecteur != null && regardee && maintenant - ouvert >= ageMaximal(LocalTime.now());
    }

    private static long ageMaximal(LocalTime heure) {
        if (heure.isAfter(AVANT_MINUIT) || heure.isBefore(APRES_MINUIT)) return Long.MAX_VALUE;
        return heure.isAfter(BIENTOT_MINUIT) ? RENOUVEAU / 2 : RENOUVEAU;
    }

    private interface Action {
        void faire() throws IOException, JSONException;
    }

    private static void enCoulisse(Action action) {
        new Thread(() -> {
            try {
                action.faire();
            } catch (IOException | JSONException erreur) {
                Log.w("Trombine", "télé : " + erreur);
            }
        }, "veille-tele").start();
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
