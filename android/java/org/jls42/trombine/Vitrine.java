package org.jls42.trombine;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.math.BigInteger;
import java.net.ServerSocket;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Où la télé vient chercher l'image du moment. Rien d'autre n'est servi : ni les photos, ni les images d'avant. L'adresse ne se
 * devine pas, car tout le Wi-Fi peut joindre ce port.
 */
final class Vitrine implements AutoCloseable {
    private static final int PATIENCE = 5000;

    private final String secret = new BigInteger(130, new SecureRandom()).toString(32);
    private final ServerSocket porte = new ServerSocket(0);
    private final ExecutorService guichets = Executors.newFixedThreadPool(2);
    private volatile Image image = new Image(0, new byte[0]);

    private record Image(int rang, byte[] octets) {}

    Vitrine() throws IOException {
        new Thread(this::accueillir, "vitrine").start();
    }

    /** @return l'adresse de cette image : une nouvelle à chaque fois, sinon la télé garderait l'ancienne */
    String poser(byte[] jpeg, String hote) {
        image = new Image(image.rang + 1, jpeg);
        return "http://" + hote + ":" + porte.getLocalPort() + chemin(image);
    }

    private String chemin(Image celle) {
        return "/" + secret + "/" + celle.rang + ".jpg";
    }

    private void accueillir() {
        while (!porte.isClosed()) {
            try {
                Socket client = porte.accept();
                guichets.execute(() -> servir(client));
            } catch (IOException fermee) {
                // La boucle s'arrête si c'est la porte ; sinon, au suivant.
            }
        }
    }

    private void servir(Socket client) {
        try (client) {
            client.setSoTimeout(PATIENCE);
            BufferedReader lignes = new BufferedReader(new InputStreamReader(client.getInputStream(), StandardCharsets.US_ASCII));
            String demande = lignes.readLine();
            for (String ligne = demande; ligne != null && !ligne.isEmpty(); ligne = lignes.readLine()) continue;
            Image celle = image;
            boolean bonne = demande != null && celle.rang > 0 && demande.startsWith("GET " + chemin(celle) + " ");
            OutputStream sortie = client.getOutputStream();
            sortie.write(entete(bonne ? "200 OK" : "404 Not Found", bonne ? celle.octets.length : 0));
            if (bonne) sortie.write(celle.octets);
            sortie.flush();
        } catch (IOException partie) {
            // La télé est déjà passée à l'image suivante.
        }
    }

    private static byte[] entete(String reponse, int taille) {
        return ("HTTP/1.1 " + reponse + "\r\nContent-Type: image/jpeg\r\nContent-Length: " + taille
                + "\r\nCache-Control: no-store\r\nAccess-Control-Allow-Origin: *\r\nConnection: close\r\n\r\n").getBytes(StandardCharsets.US_ASCII);
    }

    @Override
    public void close() {
        guichets.shutdownNow();
        try {
            porte.close();
        } catch (IOException deja) {
            // Fermée deux fois : sans importance.
        }
    }
}
