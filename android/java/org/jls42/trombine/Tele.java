package org.jls42.trombine;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.widget.ArrayAdapter;
import android.widget.Toast;
import java.util.ArrayList;
import java.util.Collection;
import java.util.List;

/** Le bouton « Télé » : choisir une télé du Wi-Fi, ou l'arrêter. */
final class Tele {
    private static final String REGLAGE_DIFFUSER = "android.settings.CAST_SETTINGS";
    private static final String CHERCHE = "Je cherche les télés de ce Wi-Fi…";
    private static final String CONSEIL = "Je cherche encore… La télé est-elle allumée, et sur le même Wi-Fi que ce téléphone ?";
    private static final int PATIENCE = 12000; // une télé allumée se signale en quelques secondes

    private final Activity activite;
    private final Runnable diaporama;
    private final List<Teles.Tele> offertes = new ArrayList<>();
    private Diffusion signalee;

    Tele(Activity activite, Runnable diaporama) {
        this.activite = activite;
        this.diaporama = diaporama;
    }

    void proposer() {
        Diffusion encours = Moteur.diffusion();
        if (encours != null && encours.etat != Diffusion.Etat.PERDUE) {
            arreter(encours);
            return;
        }
        Moteur.diffuser(null);
        choisir();
    }

    /** À appeler souvent : dit une fois que la télé ne montre plus les photos, sans attendre qu'on touche « Télé ». */
    void surveiller() {
        Diffusion encours = Moteur.diffusion();
        if (encours == null || encours == signalee || encours.etat != Diffusion.Etat.PERDUE) return;
        signalee = encours;
        dire("« " + encours.tele.nom() + " » ne montre plus les photos.");
    }

    /** Deux lignes au plus, soit 70 lettres environ : Android coupe le reste. */
    private void dire(String mots) {
        Toast.makeText(activite, mots, Toast.LENGTH_LONG).show();
    }

    private void arreter(Diffusion encours) {
        boolean marche = encours.etat == Diffusion.Etat.MARCHE;
        String mots = marche ? "Les photos passent sur « " + encours.tele.nom() + " ». Le téléphone reste libre."
                : "J'appelle « " + encours.tele.nom() + " »…";
        new AlertDialog.Builder(activite).setTitle("Sur la télé").setMessage(mots).setView(new Invites(activite, false).ligne)
                .setPositiveButton("Garder", null)
                .setNeutralButton("Choisir une autre télé", (boite, choix) -> {
                    Moteur.diffuser(null);
                    choisir();
                })
                .setNegativeButton("Arrêter", (boite, choix) -> Moteur.diffuser(null)).show();
    }

    private void choisir() {
        offertes.clear(); // celles de la dernière recherche ont pu changer d'adresse, ou rester dans une autre maison
        ArrayAdapter<String> noms = new ArrayAdapter<>(activite, android.R.layout.simple_list_item_1);
        noms.add(CHERCHE);
        Teles recherche = new Teles(activite, trouvees -> remplir(noms, trouvees));
        Invites invites = new Invites(activite, true);
        AlertDialog boite = new AlertDialog.Builder(activite).setTitle("Sur quelle télé ?").setView(invites.ligne)
                .setAdapter(noms, (fenetre, rang) -> {
                    if (rang >= offertes.size()) return;
                    invites.appliquer();
                    lancer(offertes.get(rang));
                })
                .setNeutralButton("Autre façon", (fenetre, choix) -> autrement())
                .setNegativeButton("Fermer", null).create();
        Runnable conseiller = () -> conseiller(noms);
        boite.setOnDismissListener(fenetre -> {
            recherche.close();
            boite.getListView().removeCallbacks(conseiller);
        });
        boite.show();
        boite.getListView().postDelayed(conseiller, PATIENCE);
    }

    /** La recherche continue : une télé qui arrive ensuite prend la place du conseil. */
    private void conseiller(ArrayAdapter<String> noms) {
        if (!offertes.isEmpty()) return;
        noms.clear();
        noms.add(CONSEIL);
    }

    private void remplir(ArrayAdapter<String> noms, Collection<Teles.Tele> trouvees) {
        offertes.clear();
        offertes.addAll(trouvees);
        noms.clear();
        for (Teles.Tele tele : offertes) noms.add(tele.nom());
        if (offertes.isEmpty()) noms.add(CHERCHE);
    }

    private void lancer(Teles.Tele tele) {
        Moteur.diffuser(tele);
        dire("Les photos arrivent sur « " + tele.nom() + " ».");
        Veille.demander(activite);
    }

    /** Une télé qui n'est pas « Google Cast » : Android sait recopier l'écran, sur d'autres modèles. */
    private void autrement() {
        new AlertDialog.Builder(activite).setTitle("Recopier l'écran")
                .setMessage("Si ta télé n'est pas dans la liste, Android peut lui envoyer l'écran du téléphone. "
                        + "Choisis la télé, reviens ici, puis touche « Diaporama » entre deux photos.")
                .setPositiveButton("Choisir la télé", (boite, choix) -> recopier())
                .setNeutralButton("Diaporama", (boite, choix) -> diaporama.run())
                .setNegativeButton("Fermer", null).show();
    }

    private void recopier() {
        try {
            activite.startActivity(new Intent(REGLAGE_DIFFUSER));
        } catch (ActivityNotFoundException absent) {
            dire("Réglages rapides du téléphone : touche « Caster ».");
        }
    }
}
