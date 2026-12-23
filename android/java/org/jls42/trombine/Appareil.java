package org.jls42.trombine;

import android.Manifest;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.provider.MediaStore;
import android.webkit.PermissionRequest;
import android.webkit.ValueCallback;
import android.webkit.WebView;
import java.io.File;

/** Ce que la page des photos demande au téléphone : son appareil photo, sa galerie, sa caméra en direct. */
final class Appareil extends Page.Console {
    private static final int PRISE = 1;
    private static final int CHOIX = 2;
    private static final int CAMERA = 3;

    private final Activity activite;
    private ValueCallback<Uri[]> attente;
    private PermissionRequest direct;

    Appareil(Activity activite) {
        this.activite = activite;
    }

    private boolean cameraPermise() {
        return activite.checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED;
    }

    @Override
    public boolean onShowFileChooser(WebView page, ValueCallback<Uri[]> suite, FileChooserParams demande) {
        repondre(null); // une demande oubliée bloquerait toutes les suivantes
        attente = suite;
        if (!demande.isCaptureEnabled()) return lancer(demande.createIntent(), CHOIX);
        if (cameraPermise()) return photographier();
        activite.requestPermissions(new String[] {Manifest.permission.CAMERA}, CAMERA);
        return true;
    }

    private boolean photographier() {
        File prise = Prises.fichier(activite);
        prise.delete();
        Intent appareil = new Intent(MediaStore.ACTION_IMAGE_CAPTURE).putExtra(MediaStore.EXTRA_OUTPUT, Prises.ADRESSE)
                .addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION);
        appareil.setClipData(ClipData.newRawUri("", Prises.ADRESSE));
        return lancer(appareil, PRISE);
    }

    private boolean lancer(Intent demande, int numero) {
        try {
            activite.startActivityForResult(demande, numero);
        } catch (ActivityNotFoundException | SecurityException erreur) {
            repondre(null);
        }
        return true;
    }

    void resultat(int numero, int code, Intent donnees) {
        if (numero == PRISE) repondre(Prises.fichier(activite).length() > 0 ? new Uri[] {Prises.ADRESSE} : null);
        if (numero == CHOIX) repondre(FileChooserParams.parseResult(code, donnees));
    }

    private void repondre(Uri[] photos) {
        if (attente != null) attente.onReceiveValue(photos);
        attente = null;
    }

    @Override
    public void onPermissionRequest(PermissionRequest demande) {
        boolean notre = Uri.parse(Moteur.ADRESSE).getAuthority().equals(demande.getOrigin().getAuthority());
        boolean video = demande.getResources().length == 1 && PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(demande.getResources()[0]);
        if (!notre || !video) {
            demande.deny();
        } else if (cameraPermise()) {
            demande.grant(demande.getResources());
        } else {
            direct = demande;
            activite.requestPermissions(new String[] {Manifest.permission.CAMERA}, CAMERA);
        }
    }

    /** Refusée, l'appareil photo du téléphone ne s'ouvre pas non plus : Android l'interdit à qui a demandé puis n'a pas eu. */
    void permission(int numero) {
        if (numero != CAMERA) return;
        boolean accordee = cameraPermise();
        if (direct != null && accordee) direct.grant(direct.getResources());
        else if (direct != null) direct.deny();
        else if (attente != null && accordee) photographier();
        else repondre(null);
        direct = null;
    }
}
