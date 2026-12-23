package org.jls42.trombine;

import java.io.ByteArrayOutputStream;
import java.io.DataInputStream;
import java.io.DataOutputStream;
import java.io.IOException;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.cert.X509Certificate;
import javax.net.ssl.SSLContext;
import javax.net.ssl.SSLSocket;
import javax.net.ssl.TrustManager;
import javax.net.ssl.X509TrustManager;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * Le fil avec une télé « Google Cast » : des messages JSON, chacun dans une petite enveloppe binaire précédée de sa longueur.
 *
 * Le certificat d'une télé est fait maison, comme celui de tous ces appareils : le vérifier est impossible. On ne lui confie
 * que l'adresse d'une image, sur ce réseau.
 */
final class Canal implements AutoCloseable {
    static final String LIEN = "urn:x-cast:com.google.cast.tp.connection";
    static final String POULS = "urn:x-cast:com.google.cast.tp.heartbeat";
    static final String RECEPTEUR = "urn:x-cast:com.google.cast.receiver";
    static final String MEDIA = "urn:x-cast:com.google.cast.media";
    static final String TELE = "receiver-0";
    private static final String MOI = "sender-0";
    private static final int PATIENCE = 8000;
    private static final int SILENCE = 20000; // la télé répond au pouls toutes les cinq secondes
    private static final int MESSAGE_MAX = 1 << 20;

    private final SSLSocket prise;
    private final DataInputStream entree;
    private final DataOutputStream sortie;
    private int numero;

    record Message(String sujet, JSONObject corps) {}

    Canal(String adresse, int port) throws IOException {
        try {
            SSLContext contexte = SSLContext.getInstance("TLSv1.3");
            contexte.init(null, new TrustManager[] {new Confiance()}, null);
            prise = (SSLSocket) contexte.getSocketFactory().createSocket();
        } catch (GeneralSecurityException erreur) {
            throw new IOException(erreur);
        }
        try {
            prise.connect(new InetSocketAddress(adresse, port), PATIENCE);
            prise.setSoTimeout(SILENCE);
            prise.startHandshake();
            entree = new DataInputStream(prise.getInputStream());
            sortie = new DataOutputStream(prise.getOutputStream());
        } catch (IOException erreur) {
            prise.close();
            throw erreur;
        }
    }

    /** L'adresse de ce téléphone, vue de la télé. */
    String monAdresse() {
        return prise.getLocalAddress().getHostAddress();
    }

    synchronized void dire(String destinataire, String sujet, JSONObject corps) throws IOException {
        try {
            if (!corps.has("requestId")) corps.put("requestId", ++numero);
        } catch (JSONException impossible) {
            throw new IOException(impossible);
        }
        ByteArrayOutputStream enveloppe = new ByteArrayOutputStream();
        enveloppe.write(new byte[] {8, 0}); // la version du protocole
        champ(enveloppe, 2, MOI);
        champ(enveloppe, 3, destinataire);
        champ(enveloppe, 4, sujet);
        enveloppe.write(new byte[] {40, 0}); // le corps est du texte
        champ(enveloppe, 6, corps.toString());
        sortie.writeInt(enveloppe.size());
        enveloppe.writeTo(sortie);
        sortie.flush();
    }

    /** Attend le prochain message. Vingt secondes de silence : la télé est partie. */
    Message entendre() throws IOException {
        int longueur = entree.readInt();
        if (longueur < 0 || longueur > MESSAGE_MAX) throw new IOException("message illisible");
        byte[] octets = new byte[longueur];
        entree.readFully(octets);
        return ouvrir(octets);
    }

    private static void champ(ByteArrayOutputStream enveloppe, int rang, String texte) throws IOException {
        byte[] octets = texte.getBytes(StandardCharsets.UTF_8);
        enveloppe.write(rang << 3 | 2);
        int reste = octets.length;
        for (; reste > 127; reste >>>= 7) enveloppe.write(reste & 127 | 128);
        enveloppe.write(reste);
        enveloppe.write(octets);
    }

    private static Message ouvrir(byte[] octets) throws IOException {
        String sujet = "";
        String corps = "{}";
        int[] ici = {0};
        while (ici[0] < octets.length) {
            int entete = nombre(octets, ici);
            int valeur = nombre(octets, ici);
            if ((entete & 7) != 2) continue; // un nombre : la version, ou la nature du corps
            if (valeur < 0 || valeur > octets.length - ici[0]) throw new IOException("message illisible");
            String texte = new String(octets, ici[0], valeur, StandardCharsets.UTF_8);
            ici[0] += valeur;
            if (entete >> 3 == 4) sujet = texte;
            if (entete >> 3 == 6) corps = texte;
        }
        try {
            return new Message(sujet, new JSONObject(corps));
        } catch (JSONException erreur) {
            throw new IOException(erreur);
        }
    }

    private static int nombre(byte[] octets, int[] ici) throws IOException {
        int valeur = 0;
        for (int decalage = 0; decalage < 35 && ici[0] < octets.length; decalage += 7) {
            int octet = octets[ici[0]++];
            valeur |= (octet & 127) << decalage;
            if (octet >= 0) return valeur;
        }
        throw new IOException("message illisible");
    }

    @Override
    public void close() {
        try {
            prise.close();
        } catch (IOException deja) {
            // La télé avait raccroché la première.
        }
    }

    private static final class Confiance implements X509TrustManager {
        @Override
        public void checkClientTrusted(X509Certificate[] chaine, String type) {}

        @Override
        public void checkServerTrusted(X509Certificate[] chaine, String type) {}

        @Override
        public X509Certificate[] getAcceptedIssuers() {
            return new X509Certificate[0];
        }
    }
}
