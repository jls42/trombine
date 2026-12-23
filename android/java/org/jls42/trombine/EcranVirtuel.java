package org.jls42.trombine;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.PixelFormat;
import android.hardware.display.DisplayManager;
import android.hardware.display.VirtualDisplay;
import android.media.Image;
import android.media.ImageReader;
import android.os.Handler;
import android.os.HandlerThread;
import java.io.ByteArrayOutputStream;
import java.util.function.Consumer;

/**
 * Un écran qui n'existe que pour la télé : le diaporama y joue, voir SecondEcran, et chaque scène est prise en photo une fois
 * installée. Personne d'autre que cette appli ne peut le voir.
 */
final class EcranVirtuel implements AutoCloseable {
    private static final int LARGEUR = 1920;
    private static final int HAUTEUR = 1080;
    private static final int DENSITE = 240;
    private static final int QUALITE = 88;
    private static final long INSTALLATION = 1600; // le fondu entre deux scènes est fini ; aussi RETARD dans scenes/decompte.mjs

    private final HandlerThread atelier = new HandlerThread("ecran-virtuel");
    private final Handler fil;
    private final ImageReader pellicule;
    private final VirtualDisplay ecran;
    private final Consumer<byte[]> suite;
    private boolean voulue;
    private boolean ferme;

    EcranVirtuel(Context contexte, Consumer<byte[]> suite) {
        this.suite = suite;
        atelier.start();
        fil = new Handler(atelier.getLooper());
        pellicule = ImageReader.newInstance(LARGEUR, HAUTEUR, PixelFormat.RGBA_8888, 3);
        pellicule.setOnImageAvailableListener(this::recevoir, fil);
        ecran = contexte.getSystemService(DisplayManager.class).createVirtualDisplay("Trombine", LARGEUR, HAUTEUR, DENSITE,
                pellicule.getSurface(), DisplayManager.VIRTUAL_DISPLAY_FLAG_PRESENTATION | DisplayManager.VIRTUAL_DISPLAY_FLAG_OWN_CONTENT_ONLY);
        SecondEcran.auChangement = this::photographier;
    }

    /** La scène change : on attend qu'elle soit en place. Deux changements de suite ne font qu'une image. */
    private void photographier() {
        fil.removeCallbacksAndMessages(null);
        fil.postDelayed(() -> voulue = true, INSTALLATION);
    }

    /** Toutes les images passent ici, sinon l'écran se figerait. La neige y tombe sans arrêt : la suivante n'est jamais loin. */
    private void recevoir(ImageReader source) {
        try (Image image = source.acquireLatestImage()) {
            if (image == null || !voulue) return;
            voulue = false;
            suite.accept(developper(image));
        }
    }

    private static byte[] developper(Image image) {
        Image.Plane plan = image.getPlanes()[0];
        int large = plan.getRowStride() / plan.getPixelStride(); // des colonnes en trop, à droite
        Bitmap brute = Bitmap.createBitmap(large, HAUTEUR, Bitmap.Config.ARGB_8888);
        brute.copyPixelsFromBuffer(plan.getBuffer());
        Bitmap juste = Bitmap.createBitmap(brute, 0, 0, LARGEUR, HAUTEUR);
        ByteArrayOutputStream sortie = new ByteArrayOutputStream();
        juste.compress(Bitmap.CompressFormat.JPEG, QUALITE, sortie);
        if (juste != brute) juste.recycle();
        brute.recycle();
        return sortie.toByteArray();
    }

    @Override
    public void close() {
        if (ferme) return;
        ferme = true;
        SecondEcran.auChangement = null;
        ecran.release();
        fil.removeCallbacksAndMessages(null);
        fil.post(() -> {
            pellicule.close();
            atelier.quitSafely();
        });
    }
}
