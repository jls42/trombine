# Trombine

Une fête : une personne qui n'est pas du métier photographie les participants avec un téléphone Android, les voilà dans un
décor avec un bonnet sur la tête, et la photo validée passe en diaporama sur un PC portable Windows relié à un projecteur. La
première fête est Noël ; les suivantes ne demanderont que des images.

## Règles

- **Rien ne sort du PC et du téléphone**, sauf si la personne choisit « Par Internet », le secours qui passe par un
  tunnel. Le programme n'appelle jamais Internet lui-même, ni côté serveur ni côté page. La
  politique de sécurité (`connect-src 'self'`) bloque aussi les statistiques que MediaPipe envoie à
  Google : ne pas l'assouplir.
- **Jamais de vraie photo dans git**, ni le nom d'une personne ou d'une structure, ni rien sur le public d'une soirée. Les
  personnes de `tests/photos` et de `docs/personnes` sont inventées.
- L'écran et les photos ne sont servis qu'au PC lui-même (`lib/provenance.mjs`). Un téléphone présente le code de son
  QR code. Par le tunnel, toutes les demandes viennent de ce PC : ne jamais se fier à la seule adresse.
- **Le programme est enfermé** (`node --permission`) : il ne lit que ses fichiers et ne lance rien. Ce qu'il ne peut pas
  faire se demande au gardien, par une entrée de plus dans `lib/gardien/services.mjs`, jamais par une commande.
- **« Retirer » efface vraiment**, et l'écran ne propose pas de tout effacer : un clic de trop perdrait la soirée. Toute opération qui touche aux deux dossiers de
  photos passe par `lib/photos/album.mjs`. L'affiche de la soirée (`photos/Affiches`, hors du diaporama) montre toutes les photos :
  une seule retirée l'efface, et elle n'est gardée que si toutes ses photos sont encore à l'écran.
- Rien ne part à l'écran, et rien ne s'efface, sur un seul appui malheureux (`vues.mjs`, `confirmation.mjs`).
- Une panne ne doit jamais faire perdre une photo, ni bloquer l'envoi : la détection des visages est un
  plus, pas une condition.
- Aucun clignotement ni flash à l'écran (épilepsie), aucun son.
- **« Sans père Noël » n'en laisse aucune trace**, ni sur les téléphones ni sur le PC : quelqu'un peut en avoir très peur.
  Les thèmes et les fonds où il apparaît sont marqués `pereNoel` ; tout le reste, mode d'emploi compris, n'en montre jamais.
- Personne ne disparaît d'une photo : si le détourage ne voit personne, ou oublie un seul visage, elle garde sa vraie salle. Et un
  personnage posé tout seul ne monte jamais sur un visage.
- **Deux familles d'images**, `vrai` et `dessin` : chaque thème et chaque fond dit la sienne (`style`), et chaque thème a un fond de
  son style.
- **Chaque fête a ses images** (`public/commun/fetes.mjs`) : un thème ou un fond sans `fetes` est de Noël. Un verre ou une bouteille se
  marque `alcool`, et « Sans alcool » le retire partout.
- **La page envoyée à une télé** (`ecran/tele-recue.mjs`) ne décide de rien : elle montre ce que montre le PC.
- Cloudflare publie parfois l'adresse du tunnel avec vingt minutes de retard : pas de QR code avant (`lib/gardien/publication.mjs`).
- `@mediapipe/tasks-vision` est figé en 1.2.3.
- **Avant de publier une version** : prendre les dernières versions de Node.js 24 et de cloudflared dans `construire.sh`, avec leurs
  empreintes officielles. Ce que l'on fabrique ou télécharge pour l'occasion tourne dans un conteneur ou une VM, pas sur le poste.

## Norme du code

Vérifiée par ESLint (`eslint.config.js`), sans exception :

- 25 lignes par fonction, 5 fonctions par fichier, 150 lignes par fichier, 8 méthodes par classe ;
- 4 paramètres, 3 niveaux d'imbrication, complexité de 8.

Un fichier trop long ou trop riche se découpe par sujet ; il ne se serre pas. Les noms et les commentaires
sont en français. Un commentaire dit pourquoi, pas comment.

## Commandes

| Commande                   | Effet                                                                                                       |
| -------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `npm start`                | lance le gardien et le programme : écran sur <http://localhost:8420/ecran>                                  |
| `npm run demo`             | l'écran rempli de photos d'exemple, par tous les thèmes                                                     |
| `npm run verifier`         | format, norme et tests : à lancer avant chaque commit                                                       |
| `npm run essais`           | tous les parcours dans un vrai Chrome (`tests/essai-*.mjs`), environ 8 minutes                              |
| `npm run construire`       | assemble les versions Windows et Linux dans `dist/`                                                         |
| `node guide/fabriquer.mjs` | refait `GUIDE.pdf` et `AFFICHETTE.pdf`                                                                      |
| `node outils/films.mjs`    | refait les films du README, avec la vraie appli : environ 5 minutes                                         |
| `node outils/langues.mjs`  | retraduit le README dans les 14 autres langues (`aipmt` et Codex) : à faire après un changement du français |

`node tests/essai-duree.mjs tests/photos 30 /tmp/duree` fait tourner l'écran une demi-heure, comme une soirée.
`node tests/essai-comptes.mjs /tmp/comptes 80 4242 invite` joue une soirée au hasard (gestes, coupures, PC qui redémarre)
et vérifie ensuite chaque photo : ni perdue, ni en double, ni retirée mais présente, ni affichée sans accord. Une partie
réussie prouve peu contre un hasard rare : après un changement dans `telephone/envoi/` ou `lib/photos/`, jouer huit graines
dans chaque rôle. Un compte faux ne se relance pas : lire d'abord la trace. Il ne couvre ni le filtre en direct, ni
« Suppr » sur le PC.
`node tests/essai-autres-moteurs.mjs tests/photos/groupe.jpg /tmp/moteurs` essaie la page du téléphone dans les moteurs
de Safari et de Firefox, une fois installés (`npx playwright-core install webkit firefox`).

Pour essayer avec un vrai téléphone sur le même Wi-Fi, le pare-feu de ce poste doit laisser passer les ports 8420 et 8421.
Par câble USB, `adb reverse tcp:8420 tcp:8420` suffit : la page s'ouvre alors sur `localhost`.

## Où trouver quoi

```
gardien.mjs            lance le programme enfermé, et ouvre pour lui le Wi-Fi, le tunnel ou un dossier
serveur.mjs            le programme ; lib/application.mjs assemble les morceaux
borne/                 le Wi-Fi que crée ce PC : un script par système, même langage
lib/
  gardien/             ce que le gardien sait faire, et les droits qu'il laisse au programme
  voies/               par où passent les téléphones : même Wi-Fi, Wi-Fi du PC, Internet
  aiguillage.mjs       à qui va chaque demande ; telephone.mjs vérifie qui y a droit
  lancement.mjs        où ranger la soirée, et sur quel port : variables TROMBINE_…
  routes/              une fonction par demande : écran, réglages, téléphone, validation
  photos/              dossier (la vérité), inventaire, réception, corbeille, album
  reglages/schema.mjs  tous les réglages de la soirée : une entrée de plus suffit
  certificat/          le certificat de ce PC, pour la caméra en direct
  themes/              lit et contrôle thèmes et fonds, et retire ce que le PC a écarté (`offre.mjs`)
  http/                lire un corps, répondre, servir un fichier
public/
  moteur/              de la photo à l'image finale. Commun à la photo et au direct
    visages/           trouver les visages et leur pose
    tenues/            les façons de porter un accessoire (`POSES`)
    decors/            les éléments du décor (`ELEMENTS`)
    fond/              détourer les gens et les poser dans un autre lieu
    objets.mjs         les décorations posées sur la photo
  telephone/           la page du téléphone : un fichier par geste, choix/ (les onglets), envoi/ et direct/ à part
  ecran/               le grand écran : programme (quoi), régie (quand), scenes/ (comment), relier/ (l'accueil),
                       affiche/ (l'affiche de fin de soirée)
  guide/               le mode d'emploi, touche A ; `node guide/fabriquer.mjs` en tire GUIDE.pdf
  commun/              petits outils partagés
themes/                un dossier par thème et `_fonds/` pour les lieux, sans code : voir themes/LISEZMOI.md
windows/, linux/       installation, lancement, mise à jour, désinstallation
android/               l'appli sans PC : le même serveur.mjs sous le Node de Termux, la page dans une WebView, la télé en images JPEG
                       (Google Cast). Java sans Gradle ; `android/construire.sh` l'assemble dans un conteneur. Pas encore publiée
outils/                règle ESLint maison, essai de l'installation sous Windows, films du README (`films/`)
docs/                  ce que montre le README : les films, les personnes inventées qui y jouent, et ses traductions (`langues/`). Hors du kit
sources/               images d'origine, scripts de finition et de vignettes
```

Les modules d'une page se parlent par son `etat.mjs` : un état partagé et des événements, listés en tête
du fichier.

## Comment ça marche

- **Les visages** (`moteur/visages/trouver.mjs`) : deux lectures. La première ratisse large, la seconde relit
  chaque candidat en gros plan, ce qui élimine les faux visages. Si les visages sont petits, on cherche aussi
  par quarts d'image.
- **Les accessoires** sont placés en « largeurs de visage », dans un repère attaché à chaque visage. Ils
  suivent donc la taille et l'inclinaison de la tête.
- **Les lieux** (`moteur/fond/`) : un modèle de MediaPipe sépare les gens du mur, un filtre guidé affine le contour, et
  leurs couleurs débordent un peu pour effacer le liseré. Tout contre quelqu'un, les seuils sont plus doux
  (`proximite.mjs`) : le modèle hésite sur les doigts et les cheveux. Le bas de la photo est découpé plus large : un fauteuil roulant ou
  une chaise ne sont pas des personnes pour le modèle. Environ deux secondes sur un téléphone, sans bloquer l'envoi.
- **Le dossier `photos` fait foi** : une image copiée à la main passe aussi au diaporama. Le cadrage des
  visages est inscrit dans le nom du fichier, pour le sapin et la boule à neige.
- **Deux codes secrets**, un par QR code : le téléphone principal, et les invités si le réglage les autorise.
  La route `tout-effacer` les change tous les deux ; plus aucun bouton ne l'appelle depuis la 0.3.6.
- **Le direct** a besoin d'une page sécurisée, sur le port 8421. Le programme fabrique lui-même le certificat
  de chaque PC (`lib/certificat/`), et Chrome affiche un avertissement à passer une fois.
- **Windows** : tout va dans le compte de la personne, sans droits d'administrateur. Le programme dans
  `%LOCALAPPDATA%\Programs\Trombine`, photos, réglages et journal dans `%USERPROFILE%\Trombine`, hors de OneDrive et invisible
  pour les autres comptes. `DESINSTALLER.cmd` ne laisse que les photos. Pas d'installeur `.exe` : sans signature, « Smart App
  Control » le refuse, sans bouton pour continuer ; la ligne PowerShell, elle, passe.
- **Le pare-feu de Windows** (`borne/pare-feu.ps1`, `lib/gardien/pare-feu.mjs`) est la seule chose qui demande un administrateur, et
  seulement pour les deux voies Wi-Fi. Sans cet accord, le programme n'écoute que `127.0.0.1` et `::1` (`lib/ecoute.mjs`) : écouter
  le réseau ferait surgir une alerte de Windows, qui bloque le programme quoi qu'on réponde depuis un compte ordinaire. Tant qu'il
  manque, l'écran propose « Par Internet » ou « Par le Wi-Fi » à la place du code, et dit ce que chaque choix change pour les
  photos (`public/ecran/relier/sans-code.mjs`) : Internet ne s'ouvre jamais sans qu'on l'ait choisi. Pour l'essayer sous Linux :
  `TROMBINE_RESEAU=ferme npm start`.

## Intégration continue

Chaque PR passe le format, la norme et les tests, sous Linux et sous Windows. Puis une vraie machine installe la version
assemblée et la malmène : `outils/essai-windows.ps1`, `outils/essai-linux.sh`.
