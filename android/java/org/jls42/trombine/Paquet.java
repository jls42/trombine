package org.jls42.trombine;

import android.content.Context;
import java.io.BufferedInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;

/** Le programme et les bibliothèques de Node, livrés dans l'appli : Node ne sait lire que de vrais fichiers. */
final class Paquet {
    private static final String CHARGE = "charge.zip";
    private static final String MARQUE = "version.txt";

    private Paquet() {}

    /** Déballe une fois par version. Interrompu, il recommence : la marque ne s'écrit qu'à la fin. */
    static File deballer(Context contexte) throws IOException {
        File charge = new File(contexte.getFilesDir(), "charge");
        relier(new File(charge, "node"), new File(contexte.getDataDir(), "n"));
        String version = lire(contexte.getAssets().open(MARQUE));
        File marque = new File(charge, MARQUE);
        if (marque.exists() && version.equals(new String(Files.readAllBytes(marque.toPath()), StandardCharsets.UTF_8))) return charge;
        effacer(charge);
        try (ZipInputStream zip = new ZipInputStream(new BufferedInputStream(contexte.getAssets().open(CHARGE), 1 << 16))) {
            for (ZipEntry entree = zip.getNextEntry(); entree != null; entree = zip.getNextEntry()) poser(zip, entree, charge);
        }
        Files.write(marque.toPath(), version.getBytes(StandardCharsets.UTF_8));
        return charge;
    }

    /** Le chemin inscrit dans Node lui-même : voir android/preparer-node.sh. */
    private static void relier(File bibliotheques, File lien) throws IOException {
        Files.deleteIfExists(lien.toPath());
        Files.createSymbolicLink(lien.toPath(), bibliotheques.toPath());
    }

    private static void poser(ZipInputStream zip, ZipEntry entree, File charge) throws IOException {
        File cible = new File(charge, entree.getName());
        if (!cible.getCanonicalPath().startsWith(charge.getCanonicalPath())) throw new IOException("chemin refusé");
        if (entree.isDirectory()) {
            cible.mkdirs();
            return;
        }
        cible.getParentFile().mkdirs();
        try (OutputStream sortie = new FileOutputStream(cible)) {
            copier(zip, sortie);
        }
    }

    static void copier(InputStream entree, OutputStream sortie) throws IOException {
        byte[] tampon = new byte[1 << 16];
        for (int lus = entree.read(tampon); lus > 0; lus = entree.read(tampon)) sortie.write(tampon, 0, lus);
    }

    private static String lire(InputStream entree) throws IOException {
        try (InputStream flux = entree) {
            return new String(toutLire(flux), StandardCharsets.UTF_8);
        }
    }

    /** readAllBytes n'existe que depuis Android 13. */
    private static byte[] toutLire(InputStream flux) throws IOException {
        ByteArrayOutputStream sortie = new ByteArrayOutputStream();
        copier(flux, sortie);
        return sortie.toByteArray();
    }

    private static void effacer(File fichier) {
        File[] contenu = fichier.listFiles();
        if (contenu != null) for (File enfant : contenu) effacer(enfant);
        fichier.delete();
    }
}
