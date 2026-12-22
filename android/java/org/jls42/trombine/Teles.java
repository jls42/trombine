package org.jls42.trombine;

import android.content.Context;
import android.net.nsd.NsdManager;
import android.net.nsd.NsdServiceInfo;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.nio.charset.StandardCharsets;
import java.util.ArrayDeque;
import java.util.Collection;
import java.util.Collections;
import java.util.Deque;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.function.Consumer;

/** Les télés « Google Cast » du Wi-Fi : elles s'annoncent toutes seules, il suffit d'écouter. */
final class Teles implements AutoCloseable, NsdManager.DiscoveryListener {
    private static final String ANNONCE = "_googlecast._tcp";
    private static final int A_UN_ECRAN = 1; // premier bit des capacités : les enceintes et leurs groupes ne l'ont pas

    record Tele(String nom, String adresse, int port) {}

    private final NsdManager annuaire;
    private final Consumer<Collection<Tele>> suite;
    private final Handler fil = new Handler(Looper.getMainLooper());
    private final Map<String, Tele> trouvees = new TreeMap<>();
    private final Deque<NsdServiceInfo> aDemander = new ArrayDeque<>();
    private boolean occupe; // Android ne sait demander qu'une adresse à la fois
    private boolean ferme;

    Teles(Context contexte, Consumer<Collection<Tele>> suite) {
        this.suite = suite;
        annuaire = contexte.getSystemService(NsdManager.class);
        annuaire.discoverServices(ANNONCE, NsdManager.PROTOCOL_DNS_SD, this);
    }

    @Override
    public void onServiceFound(NsdServiceInfo annonce) {
        fil.post(() -> {
            aDemander.add(annonce);
            demander();
        });
    }

    @SuppressWarnings("deprecation") // sa remplaçante n'existe que depuis Android 14
    private void demander() {
        if (occupe || ferme || aDemander.isEmpty()) return;
        occupe = true;
        annuaire.resolveService(aDemander.remove(), new NsdManager.ResolveListener() {
            @Override
            public void onServiceResolved(NsdServiceInfo annonce) {
                fil.post(() -> noter(annonce));
            }

            @Override
            public void onResolveFailed(NsdServiceInfo annonce, int raison) {
                Log.w("Trombine", "télé sans adresse, raison " + raison);
                fil.post(() -> suivante());
            }
        });
    }

    private void noter(NsdServiceInfo annonce) {
        byte[] nom = annonce.getAttributes().get("fn"); // le nom choisi par la maison : « Salon »
        String lisible = nom == null ? annonce.getServiceName() : new String(nom, StandardCharsets.UTF_8);
        String adresse = adresse(annonce);
        if (adresse != null && montreDesImages(annonce.getAttributes().get("ca")))
            trouvees.put(annonce.getServiceName(), new Tele(lisible, adresse, annonce.getPort()));
        if (!ferme) suite.accept(trouvees.values());
        suivante();
    }

    /** Dans le doute, on la propose : une ligne de trop gêne moins qu'une télé introuvable. */
    private static boolean montreDesImages(byte[] capacites) {
        if (capacites == null) return true;
        try {
            return (Long.parseLong(new String(capacites, StandardCharsets.US_ASCII)) & A_UN_ECRAN) != 0;
        } catch (NumberFormatException inconnues) {
            return true;
        }
    }

    /** La télé viendra chercher les images ici par le même chemin : une adresse IPv4, simple à écrire dans un lien. */
    @SuppressWarnings("deprecation") // la remplaçante de getHost n'existe que depuis Android 14
    private static String adresse(NsdServiceInfo annonce) {
        List<InetAddress> toutes = Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE
                ? annonce.getHostAddresses() : Collections.singletonList(annonce.getHost());
        for (InetAddress une : toutes) if (une instanceof Inet4Address) return une.getHostAddress();
        return null;
    }

    private void suivante() {
        occupe = false;
        demander();
    }

    @Override
    public void onServiceLost(NsdServiceInfo annonce) {
        fil.post(() -> {
            if (trouvees.remove(annonce.getServiceName()) != null && !ferme) suite.accept(trouvees.values());
        });
    }

    @Override
    public void onStartDiscoveryFailed(String type, int raison) {
        Log.w("Trombine", "recherche des télés impossible, raison " + raison);
    }

    @Override
    public void onStopDiscoveryFailed(String type, int raison) {}

    @Override
    public void onDiscoveryStarted(String type) {}

    @Override
    public void onDiscoveryStopped(String type) {}

    @Override
    public void close() {
        if (ferme) return;
        ferme = true;
        try {
            annuaire.stopServiceDiscovery(this);
        } catch (IllegalArgumentException jamaisPartie) {
            Log.i("Trombine", "recherche déjà finie");
        }
    }
}
