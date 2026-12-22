package org.jls42.trombine;

import android.content.ContentProvider;
import android.content.ContentValues;
import android.content.Context;
import android.database.Cursor;
import android.database.MatrixCursor;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.provider.OpenableColumns;
import java.io.File;
import java.io.FileNotFoundException;

/** Où l'appareil photo du téléphone dépose sa photo. Une seule à la fois, dans le cache de l'appli, puis elle est remplacée. */
public final class Prises extends ContentProvider {
    static final Uri ADRESSE = Uri.parse("content://org.jls42.trombine.prises/prise.jpg");

    static File fichier(Context contexte) {
        return new File(contexte.getCacheDir(), "prise.jpg");
    }

    @Override
    public ParcelFileDescriptor openFile(Uri uri, String mode) throws FileNotFoundException {
        if (!ADRESSE.equals(uri)) throw new FileNotFoundException();
        return ParcelFileDescriptor.open(fichier(getContext()), ParcelFileDescriptor.parseMode(mode));
    }

    @Override
    public Cursor query(Uri uri, String[] projection, String selection, String[] valeurs, String tri) {
        String[] colonnes = projection != null ? projection : new String[] {OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE};
        MatrixCursor lignes = new MatrixCursor(colonnes);
        MatrixCursor.RowBuilder ligne = lignes.newRow();
        for (String colonne : colonnes) {
            if (OpenableColumns.DISPLAY_NAME.equals(colonne)) ligne.add("prise.jpg");
            else if (OpenableColumns.SIZE.equals(colonne)) ligne.add(fichier(getContext()).length());
            else ligne.add(null);
        }
        return lignes;
    }

    @Override
    public boolean onCreate() {
        return true;
    }

    @Override
    public String getType(Uri uri) {
        return "image/jpeg";
    }

    @Override
    public Uri insert(Uri uri, ContentValues valeurs) {
        return null;
    }

    @Override
    public int delete(Uri uri, String selection, String[] valeurs) {
        return 0;
    }

    @Override
    public int update(Uri uri, ContentValues fiche, String selection, String[] valeurs) {
        return 0;
    }
}
