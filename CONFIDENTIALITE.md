# Confidentialité

Trombine est fait pour photographier des gens pendant une fête. Voici où vont leurs photos, qui peut les voir, et les bons
réflexes quand on organise.

## En bref

- **Les photos restent sur le PC et le téléphone.** Aucun compte, aucun serveur à nous, aucune statistique, aucun cookie.
- **Personne d'autre ne les reçoit.** Seule exception, si tu la choisis : « Par Internet », où elles passent par les serveurs de
  Cloudflare ([ce que ça change](#le-rôle-de-cloudflare)).
- **« Retirer » efface vraiment.** Pour tout effacer, vide le dossier des photos : le programme ne le fait jamais de lui-même.
- **On demande aux gens avant, et un non reste un non.** C'est à peu près tout ce qu'il y a à faire.

## Ce qui est gardé, où, et combien de temps

| Quoi                                  | Où                                      | Jusqu'à quand                                                |
| ------------------------------------- | --------------------------------------- | ------------------------------------------------------------ |
| Les photos envoyées à l'écran         | sur le PC, dossier `Trombine/photos`    | « Retirer », ou le jour où tu vides ce dossier               |
| Celles des invités, si tu les modères | sur le PC, dossier `Trombine/attente`   | accord, refus, « Retirer », ou « Effacer », touche E         |
| L'affiche de la soirée, si tu la fais | sur le PC, `Trombine/photos/Affiches`   | la moindre photo retirée, ou le jour où tu vides le dossier  |
| Une photo qui n'a pas pu partir       | dans la page du téléphone qui l'a prise | son envoi, son retrait, ou la page rouverte après un jour    |
| Une photo mise à l'abri, « Garder »   | dans ce téléphone, avec ses images      | le jour où tu l'effaces : « Retirer » n'y touche pas         |
| Le petit mot, le logo, le Wi-Fi saisi | sur le PC, dossier `Trombine`           | la désinstallation, si tu demandes d'effacer les photos      |
| Un journal de dépannage               | sur le PC, `Trombine/journal.log`       | pareil. Des heures, des tailles et des pannes ; aucune photo |

Le dossier `Trombine` est dans ton dossier personnel : les autres comptes du PC ne le voient pas, et OneDrive ne le copie pas.

L'appareil photo de certains téléphones garde aussi la photo d'origine dans sa galerie, et Google Photos peut alors l'envoyer en
ligne. Coupe cette sauvegarde avant la fête, et regarde la galerie à la fin.

## Comment ça marche

- **Les visages sont cherchés dans le téléphone**, seulement pour poser un bonnet au bon endroit. Le programme ne reconnaît personne
  et ne garde rien des visages, sauf leur place dans l'image, pour bien cadrer la photo sur l'écran.
- **La photo envoyée est redessinée** : ni position GPS, ni modèle du téléphone. Son nom dit seulement le jour et l'heure de l'envoi.
- **Le grand écran et les photos ne s'ouvrent que sur le PC.** Un téléphone entre avec le code secret du QR code.
- **Le bouton « Télé », si tu t'en sers**, envoie l'image de l'écran à la télé que tu choisis, par ton réseau. C'est le navigateur qui
  s'en charge.
- **Les pages n'ont pas le droit d'appeler Internet** : le navigateur le leur interdit. Seules l'installation et la mise à jour
  vont sur GitHub, quand tu les demandes.

## Le rôle de Cloudflare

Sur le même Wi-Fi, ou avec « Le Wi-Fi de ce PC », cette partie ne te concerne pas : les photos ne sortent pas de la salle.

« Par Internet » est une voie de secours, coupée au départ. Les photos passent alors par un
[tunnel gratuit et sans compte](https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/) de Cloudflare, une entreprise
américaine dont beaucoup de sites se servent déjà. Il se ferme avec le programme.

**Le trajet est chiffré, mais pas d'un bout à l'autre** : Cloudflare ouvre le chiffrement au milieu, comme pour les sites qui passent par
lui. Il pourrait donc techniquement voir les photos. Nous n'avons rien trouvé qui dise qu'il les regarde ou les garde, et Trombine
demande qu'aucune ne soit conservée en chemin (`no-store`).

**En pratique :**

- **En famille ou entre amis**, sers-t'en si cela t'arrange, et dis-le simplement aux gens.
- **Pour une association, une école ou une entreprise**, choisis plutôt l'une des deux autres voies : tout reste sur place, et la
  question ne se pose plus. Le RGPD prévoit en principe un contrat avec un prestataire comme celui-ci, et il n'y en a pas sans compte.

Pour les curieux, voici ce que disent ses textes, lus le **14 décembre 2026** et résumés en français :

| La question                                     | Ce qu'en dit Cloudflare                                                                                                                                                                                  | Où                                                                                                 |
| ----------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| Garde-t-il les photos ?                         | Pour ses services principaux, il « does not store customer content » (« ne stocke pas le contenu des clients »). Il ne parle pas du tunnel sans compte en particulier.                                   | [Page RGPD](https://www.cloudflare.com/trust-hub/gdpr/)                                            |
| Que note-t-il ?                                 | Des données sur le trafic, comme les adresses IP, pour une durée limitée, sans dire laquelle.                                                                                                            | [Page RGPD](https://www.cloudflare.com/trust-hub/gdpr/)                                            |
| Vend-il des données ?                           | Il s'engage à ne pas vendre ni louer les données personnelles. Il peut partager des statistiques anonymes.                                                                                               | [Politique de confidentialité](https://www.cloudflare.com/privacypolicy/), du 4 novembre 2025      |
| Et les autorités ?                              | Il répond aux demandes légales, et dit n'avoir jamais donné à la police un accès continu à son réseau.                                                                                                   | [Rapport de transparence](https://www.cloudflare.com/transparency/)                                |
| Est-ce nous, le produit ?                       | Rien ne l'indique, mais il ne l'exclut pas par écrit : ses conditions lui donnent un droit d'usage large sur ce qu'on envoie ou publie sur ses services, sans parler d'une photo qui ne fait que passer. | [Conditions d'utilisation](https://www.cloudflare.com/website-terms/), article 2, du 1er août 2025 |
| Y a-t-il un contrat de protection des données ? | Pas sans compte : le sien complète un abonnement.                                                                                                                                                        | [Accord sur les données](https://www.cloudflare.com/cloudflare-customer-dpa/), du 3 avril 2026     |

## Avec les gens que tu photographies

**En famille ou entre amis, le bon sens suffit** : on demande, on montre la photo, et un non reste un non.

**Pour une association, une école ou une entreprise**, c'est à peine plus. La structure est responsable des photos, au sens du RGPD :
autant s'organiser un peu avant.

1. **Préviens.** Une [affichette à imprimer](AFFICHETTE.pdf) le fait pour toi, à mettre près de l'appareil.
2. **Demande l'accord** : à quoi sert la photo, où on la montre, combien de temps tu la gardes. Ta structure a peut-être déjà une
   autorisation signée : regarde si elle couvre la fête. Sinon, un mot signé est plus simple à retrouver qu'un oui à l'oral.
   Pour un mineur, ce sont ses parents ou son représentant légal qui donnent l'accord. Un adulte sous tutelle ou curatelle décide
   lui-même quand il le peut, avec l'aide de son tuteur ou de son curateur si besoin.
3. **Montre l'aperçu avant d'envoyer** : « On l'affiche à l'écran ? »
4. **Après la fête, garde ou efface**, selon ce que tu as dit : touche E, « Ouvrir le dossier des photos ». Si tu effaces, vide aussi la
   corbeille. Celles qui restent dans ce dossier repasseront à l'écran la fois suivante. L'affiche, si tu l'as faite, est dans son
   sous-dossier « Affiches » : efface-la avec elles.
5. **Pour les publier ensuite**, sur Facebook ou dans un journal, redemande : c'est un autre accord.

**Quelqu'un change d'avis ?** « Retirer », sur le téléphone qui a pris la photo : il garde la liste des vingt dernières, tant que sa
page reste ouverte. Sinon, la touche `Suppr` sur le PC, quand la photo y est en grand.

Deux réglages, touche R, méritent d'en parler d'abord avec ta structure : « Les invités prennent aussi des photos » et « Chacun peut
garder sa photo sur son téléphone ». Si des invités prennent des photos, coche aussi « Valider les photos des invités avant de les
afficher » : sans cela, elles passent tout de suite à l'écran.

Pour aller plus loin : le [guide de la CNIL pour les associations](https://www.cnil.fr/sites/cnil/files/atoms/files/cnil-guide_association.pdf)
et [le droit à l'image, par le ministère chargé de la vie associative](https://associations.gouv.fr/le-droit-limage). Cette page
explique le programme ; elle ne remplace pas un conseil juridique.

## Une question, une erreur ?

Ouvre un [ticket](https://github.com/jls42/trombine/issues), sans photo ni nom de personne. Pour une faille de sécurité, voir
[SECURITY.md](SECURITY.md).
