package org.jls42.trombine;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.os.PowerManager;
import android.provider.Settings;

/**
 * Le téléphone posé, écran éteint et débranché : un OnePlus fermait l'appli au bout de cinq minutes, et la télé avec. Android
 * sait demander à la personne de la laisser tourner.
 */
final class Veille {
    private static boolean demandee; // une fois par ouverture : un refus est une réponse

    private Veille() {}

    @SuppressLint("BatteryLife") // une soirée de photos, voulue et visible : c'est l'usage prévu
    static void demander(Activity activite) {
        String appli = activite.getPackageName();
        boolean permise = activite.getSystemService(PowerManager.class).isIgnoringBatteryOptimizations(appli);
        if (permise || demandee) return;
        demandee = true;
        try {
            activite.startActivity(new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:" + appli)));
        } catch (ActivityNotFoundException absente) {
            // Ce téléphone ne pose pas la question : rien à demander.
        }
    }
}
