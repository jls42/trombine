package org.jls42.trombine;

import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Context;
import android.content.SharedPreferences;
import android.net.Uri;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Log;
import java.io.File;
import java.io.FileInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.Arrays;
import java.util.HashSet;
import java.util.Set;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.TimeUnit;

/**
 * Chaque photo de la soirée va aussi dans la galerie du téléphone, album « Trombine » : on les y retrouve, on les partage.
 *
 * « Retirer » efface vraiment : la copie disparaît avec la photo. Mais un dossier illisible ne prouve rien, et n'efface rien.
 */
final class Galerie {
    static final String ALBUM = Environment.DIRECTORY_PICTURES + "/Trombine";
    private static final long RYTHME = 2;

    private final ContentResolver magasin;
    private final SharedPreferences copies; // nom de la photo -> adresse de sa copie
    private final File photos;
    private final ScheduledExecutorService file = Executors.newSingleThreadScheduledExecutor();

    Galerie(Context contexte, File photos) {
        this.magasin = contexte.getContentResolver();
        this.copies = contexte.getSharedPreferences("galerie", Context.MODE_PRIVATE);
        this.photos = photos;
        file.scheduleWithFixedDelay(this::accorder, RYTHME, RYTHME, TimeUnit.SECONDS);
    }

    void fermer() {
        file.execute(this::accorder); // la dernière photo, envoyée à l'instant
        file.shutdown();
    }

    private void accorder() {
        try {
            String[] noms = photos.list((dossier, nom) -> nom.endsWith(".jpg") && !nom.startsWith("."));
            if (noms == null) return;
            Set<String> presentes = new HashSet<>(Arrays.asList(noms));
            for (String nom : noms) if (!copies.contains(nom)) copier(nom);
            for (String nom : new HashSet<>(copies.getAll().keySet())) if (!presentes.contains(nom)) effacer(nom);
        } catch (IOException | RuntimeException erreur) {
            Log.w("Trombine", "copie dans la galerie remise à plus tard", erreur); // au prochain passage
        }
    }

    private void copier(String nom) throws IOException {
        ContentValues fiche = new ContentValues();
        fiche.put(MediaStore.Images.Media.DISPLAY_NAME, nom);
        fiche.put(MediaStore.Images.Media.MIME_TYPE, "image/jpeg");
        fiche.put(MediaStore.Images.Media.RELATIVE_PATH, ALBUM);
        fiche.put(MediaStore.Images.Media.IS_PENDING, 1);
        Uri copie = magasin.insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, fiche);
        if (copie == null) throw new IOException("la galerie ne répond pas");
        try (InputStream entree = new FileInputStream(new File(photos, nom)); OutputStream sortie = magasin.openOutputStream(copie)) {
            Paquet.copier(entree, sortie);
        } catch (IOException erreur) {
            magasin.delete(copie, null, null);
            throw erreur;
        }
        ContentValues finie = new ContentValues();
        finie.put(MediaStore.Images.Media.IS_PENDING, 0);
        magasin.update(copie, finie, null, null);
        copies.edit().putString(nom, copie.toString()).apply();
    }

    private void effacer(String nom) {
        magasin.delete(Uri.parse(copies.getString(nom, "")), null, null);
        copies.edit().remove(nom).apply();
    }
}
