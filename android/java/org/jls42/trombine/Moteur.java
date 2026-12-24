package org.jls42.trombine;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.net.wifi.WifiManager;
import android.os.IBinder;
import android.os.PowerManager;
import android.util.Log;
import android.webkit.CookieManager;
import java.io.BufferedReader;
import java.io.File;
import java.io.IOException;
import java.io.InputStreamReader;
import java.math.BigInteger;
import java.security.SecureRandom;
import java.util.List;
import java.util.Map;

/**
 * Le programme de Trombine, celui du PC, lancé par Node sur ce téléphone.
 *
 * Dans un service, il continue quand on passe à l'appareil photo ou que l'écran s'éteint : la télé ne s'arrête pas. Il
 * s'arrête quand on quitte l'appli, ou qu'on la balaie de la liste des applis ouvertes.
 */
public final class Moteur extends Service {
    static final int PORT = 8420;
    static final String ADRESSE = "http://localhost:" + PORT;
    private static final String JOURNAL = "Trombine";
    private static final String CANAL = "marche";
    private static final int FINI = 3; // voir serveur.mjs : quitté depuis l'écran
    private static final int PRIS = 4; // voir serveur.mjs : son port est pris
    private static final int INSISTANCE = 8; // l'ancien programme rend parfois le port un peu tard
    private static final String PRET = "  prêt : ";
    private static final long REPOS = 1500; // avant de relancer un programme qui vient de planter
    private static final long SOIREE = 12 * 3600 * 1000L; // pas une semaine : le téléphone doit finir par dormir

    /** Pourquoi rien ne démarre, en mots simples, ou null si tout va bien. */
    static volatile String souci;

    static volatile boolean quitte;

    /** Dit par notre programme lui-même : une autre appli qui aurait pris son port ne peut pas se faire passer pour lui. */
    static volatile boolean pret;


    private static Moteur actuel;

    private volatile boolean arret;
    private Process programme;
    private Diffusion diffusion;
    private WifiManager.WifiLock wifi;
    private PowerManager.WakeLock eveil;
    private Galerie galerie;
    private SecondEcran secondEcran;

    static File soiree(Context contexte) {
        return new File(contexte.getFilesDir(), "soiree");
    }

    @Override
    public void onCreate() {
        super.onCreate();
        quitte = false;
        souci = null;
        pret = false;
        startForeground(1, annonce(), ServiceInfo.FOREGROUND_SERVICE_TYPE_CONNECTED_DEVICE);
        resterEveille();
        galerie = new Galerie(this, new File(soiree(this), "photos"));
        secondEcran = new SecondEcran(this);
        actuel = this;
        new Thread(this::tourner, "programme").start();
    }

    static Diffusion diffusion() {
        return actuel == null ? null : actuel.diffusion;
    }

    /** @param tele où montrer le diaporama, ou null pour arrêter */
    static void diffuser(Teles.Tele tele) {
        if (actuel != null) actuel.changerDeTele(tele);
    }

    private void changerDeTele(Teles.Tele tele) {
        if (diffusion != null) diffusion.close();
        diffusion = null;
        if (tele == null) return;
        try {
            diffusion = new Diffusion(this, tele);
        } catch (IOException erreur) {
            Log.e(JOURNAL, "diffusion impossible", erreur);
        }
    }

    /** Relance le programme s'il plante : les photos sont sur le disque, rien ne se perd. */
    private void tourner() {
        int refus = 0;
        while (!arret) {
            try {
                int code = lancer();
                pret = false;
                presenter("", "; Max-Age=0"); // le port est libre : une autre appli pourrait le prendre, et lire la clé
                refus = code == PRIS ? refus + 1 : 0;
                if (refus > INSISTANCE) throw new IOException("port pris");
                Log.i(JOURNAL, "programme arrêté : " + code);
                if (code == FINI) {
                    quitte = true;
                    stopSelf();
                    return;
                }
                Thread.sleep(REPOS);
            } catch (IOException erreur) {
                if (arret) return; // « Quitter » a coupé la lecture : rien n'a raté
                Log.e(JOURNAL, "démarrage impossible", erreur);
                souci = "Trombine n'a pas pu démarrer. Redémarre le téléphone, ou libère un peu de place, puis rouvre l'appli.";
                return;
            } catch (InterruptedException erreur) {
                return;
            }
        }
    }

    private int lancer() throws IOException, InterruptedException {
        // Les vrais chemins : Node, enfermé, n'a pas le droit de suivre le lien « /data/user/0 ».
        File charge = Paquet.deballer(this).getCanonicalFile();
        File prog = new File(charge, "programme");
        soiree(this).mkdirs();
        File soiree = soiree(this).getCanonicalFile();
        String node = new File(getApplicationInfo().nativeLibraryDir, "libnode.so").getPath();
        ProcessBuilder demande = new ProcessBuilder(commande(node, prog, soiree));
        // Toute appli de ce téléphone peut joindre « localhost » : l'écran et les photos ne s'ouvrent qu'à qui présente cette
        // clé. Une neuve à chaque lancement : l'ancienne, même surprise, ne vaut plus rien.
        String cle = new BigInteger(160, new SecureRandom()).toString(32);
        demande.environment().putAll(Map.of("LD_LIBRARY_PATH", new File(charge, "node").getPath(), "TROMBINE_DOSSIER", soiree.getPath(),
                "TROMBINE_PORT", String.valueOf(PORT), "TROMBINE_CLE", cle, "HOME", getFilesDir().getPath(), "TMPDIR", getCacheDir().getPath()));
        synchronized (this) {
            if (arret) return FINI;
            programme = demande.directory(prog).redirectErrorStream(true).start();
        }
        try (BufferedReader lignes = new BufferedReader(new InputStreamReader(programme.getInputStream()))) {
            for (String ligne = lignes.readLine(); ligne != null; ligne = lignes.readLine()) {
                Log.i(JOURNAL, ligne);
                if (pret || !ligne.contains(PRET)) continue;
                presenter(cle, "");
                pret = true;
            }
        }
        return programme.waitFor();
    }

    /** Les mêmes droits que sur PC : voir lib/gardien/droits.mjs. */
    private static List<String> commande(String node, File prog, File soiree) {
        return List.of(node, "--disable-sigusr1", "--permission", "--no-experimental-sqlite", "--allow-fs-read=" + prog + "/",
                "--allow-fs-read=" + soiree + "/", "--allow-fs-write=" + soiree + "/", new File(prog, "serveur.mjs").getPath());
    }

    private static void presenter(String cle, String duree) {
        CookieManager.getInstance().setCookie(ADRESSE, "cle=" + cle + "; Path=/; HttpOnly; SameSite=Strict" + duree);
    }

    private void resterEveille() {
        WifiManager gestion = (WifiManager) getApplicationContext().getSystemService(WIFI_SERVICE);
        wifi = gestion.createWifiLock(WifiManager.WIFI_MODE_FULL_HIGH_PERF, "trombine:wifi");
        wifi.acquire();
        eveil = ((PowerManager) getSystemService(POWER_SERVICE)).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "trombine:marche");
        eveil.setReferenceCounted(false); // le reprendre repousse son terme
        eveil.acquire(SOIREE);
    }

    /** Une soirée de plus, à chaque retour dans l'appli : ouverte la veille, elle s'endormait en pleine fête, et la télé avec. */
    static void tenir() {
        if (actuel != null) actuel.eveil.acquire(SOIREE);
    }

    private Notification annonce() {
        NotificationManager gestion = getSystemService(NotificationManager.class);
        gestion.createNotificationChannel(new NotificationChannel(CANAL, "Trombine est ouvert", NotificationManager.IMPORTANCE_LOW));
        PendingIntent retour = PendingIntent.getActivity(this, 0, new Intent(this, Accueil.class), PendingIntent.FLAG_IMMUTABLE);
        return new Notification.Builder(this, CANAL).setSmallIcon(R.drawable.ic_photo).setContentTitle("Trombine est ouvert")
                .setContentText("Les photos passent à l'écran.").setContentIntent(retour).setOngoing(true).build();
    }

    @Override
    public int onStartCommand(Intent demande, int drapeaux, int numero) {
        return START_NOT_STICKY;
    }

    /** Balayée de la liste des applis ouvertes : la personne a fini. */
    @Override
    public void onTaskRemoved(Intent racine) {
        stopSelf();
    }

    @Override
    public void onDestroy() {
        synchronized (this) {
            arret = true;
            if (programme != null) programme.destroy();
        }
        pret = false; // Android garde souvent l'appli en mémoire : rouverte, elle doit attendre le nouveau programme
        actuel = null;
        changerDeTele(null);
        secondEcran.fermer();
        galerie.fermer();
        if (wifi.isHeld()) wifi.release();
        if (eveil.isHeld()) eveil.release();
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent demande) {
        return null;
    }
}
