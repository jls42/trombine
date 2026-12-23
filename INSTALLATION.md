# Ce que l'installation fait sur ton PC

Coller une ligne dans un terminal demande de la confiance. Voici tout ce qui se passe, et comment le vérifier. La page commence par
Windows ; [Linux](#sous-linux) vient ensuite, avec les mêmes questions.

## En bref

- **Trombine pose un dossier et des icônes, dans ton compte.** C'est tout, et aucun droit d'administrateur n'est demandé.
- **Une seule chose en demande, plus tard, et seulement si tu le choisis** : laisser entrer les téléphones du Wi-Fi, sous Windows.
  « Par Internet » s'en passe.
- **Rien ne démarre avec le PC.** « Quitter », touche E, arrête tout.
- **Pas de compte, pas de statistiques.** Les photos restent sur le PC et le téléphone, sauf si tu choisis « Par Internet ».
- **Tout s'enlève** depuis les Paramètres de Windows, ou depuis le menu des applications sous Linux.

Ce n'est pas une promesse en l'air. Le 13 décembre 2026, avec la version 0.3.1, une machine Windows neuve de GitHub (Windows
Server 2025, de la même base que Windows 11) a été comparée avant et après l'installation. Ses services, ses tâches planifiées, ce qui
démarre avec elle, ses variables, ses certificats et le réglage de sécurité de PowerShell n'ont pas bougé. Pendant que Trombine
tournait, il n'a ouvert aucune connexion vers l'extérieur.

## Sous Windows

### La ligne à coller, mot à mot

```powershell
irm https://github.com/jls42/trombine/releases/latest/download/installer.ps1 | iex
```

| Morceau   | Ce qu'il fait                                                      |
| --------- | ------------------------------------------------------------------ |
| `irm`     | télécharge un texte (`Invoke-RestMethod`)                          |
| l'adresse | le script d'installation de la dernière version, publié sur GitHub |
| `\|`      | donne ce texte à la commande suivante                              |
| `iex`     | l'exécute (`Invoke-Expression`), comme si tu l'avais tapé toi-même |

**Pour le lire sans le lancer**, colle la même ligne sans `| iex` : il s'affiche, et rien ne s'exécute. Il est aussi
[dans ce dépôt](windows/installer.ps1) : une soixantaine de lignes.

### Étape par étape

Tout se fait avec tes droits ordinaires :

1. Il télécharge `Trombine.zip` depuis GitHub, environ 155 Mo.
2. Il l'extrait dans tes Téléchargements, dossier `Trombine`, et lance [`installation.ps1`](windows/installation.ps1).
3. Il arrête Trombine s'il tourne déjà, et aucun autre programme.
4. Il le copie dans `AppData\Local\Programs\Trombine`, dans ton dossier personnel. De cette copie seulement, il retire la marque
   « téléchargé d'Internet », qui pourrait la faire bloquer par Windows.
5. Il pose les icônes de ton bureau et de ton menu Démarrer.
6. Il s'inscrit dans tes « Applications installées », pour que tu puisses l'enlever.

**Tu avais la 0.5.0, ou une version d'avant ?** Elle était installée pour tout le PC, dans `C:\Program Files`. Windows demande alors une
dernière autorisation, pour l'enlever. Tes photos, tes réglages et l'accord donné au pare-feu sont gardés.

### Le « Oui » du pare-feu

Le pare-feu de Windows empêche les autres appareils d'entrer sur ce PC, et c'est très bien. Pour « Le même Wi-Fi » et « Le Wi-Fi de
ce PC », les téléphones doivent pourtant l'atteindre.

- **Trombine ne le demande que si tu choisis le Wi-Fi** : « Par le Wi-Fi » à l'ouverture, ou « Autoriser les téléphones »
  plus tard. Une petite fenêtre te prévient, puis Windows te pose sa question. Elle porte sur `netsh`, l'outil de Windows qui règle
  le pare-feu.
- **Ton « Oui » ne vaut que pour cela** : `netsh` ajoute une règle, et s'arrête. Trombine, lui, n'a jamais ces droits.
- **La règle est étroite** : les ports 8420 et 8421, pour ce programme seulement, et depuis le réseau local seulement.
- **Tant que tu n'as pas dit « Oui »**, Trombine n'écoute que ce PC : personne d'autre ne peut le joindre.
- **« Par Internet » n'en a pas besoin** : c'est ton PC qui appelle Cloudflare, et rien n'entre chez lui.

Pour le faire toi-même, sans le bouton, dans un PowerShell ouvert en administrateur avec ton compte. Rouvre ensuite Trombine, qui le verra :

```powershell
$node = "$env:LOCALAPPDATA\Programs\Trombine\programme\node.exe"
New-NetFirewallRule -DisplayName Trombine -Direction Inbound -Action Allow -Protocol TCP -LocalPort 8420, 8421 -Program $node -RemoteAddress LocalSubnet
```

**Un antivirus peut avoir son propre pare-feu**, comme Norton, McAfee ou Bitdefender, et cette règle ne vaut pas chez lui. L'écran te le
signale : autorises-y « Node.js ».

### L'option « Bypass »

Ces scripts sont lancés avec l'option `-ExecutionPolicy Bypass`. Elle ne vaut que pour ce lancement : le réglage du PC ne change pas.

### Ce qui est posé sur le PC

| Où                                  | Quoi                                                                                            | À la désinstallation                    |
| ----------------------------------- | ----------------------------------------------------------------------------------------------- | --------------------------------------- |
| `AppData\Local\Programs\Trombine`   | le programme, environ 260 Mo                                                                    | enlevé                                  |
| Pare-feu, règle « Trombine »        | seulement si tu as dit « Oui » : deux ports, pour ce programme et le réseau local               | enlevée, avec un dernier « Oui »        |
| Bureau                              | « Trombine » et « Photos de Trombine »                                                          | enlevés                                 |
| Menu Démarrer, dossier « Trombine » | lancer, mettre à jour, désinstaller                                                             | enlevé                                  |
| « Applications installées »         | une ligne « Trombine »                                                                          | enlevée                                 |
| Téléchargements, dossier `Trombine` | le dossier d'installation. Copié sur une clé USB, il installe un PC sans Internet               | enlevé                                  |
| Ton dossier personnel, `Trombine`   | au premier lancement : les photos, les réglages et un journal ([le détail](CONFIDENTIALITE.md)) | reste, sauf si tu demandes de l'effacer |
| `AppData\Local\Trombine`            | au premier lancement : un profil d'Edge à part, pour ne pas toucher au tien                     | enlevé                                  |

### Ce qu'il y a dans le programme

| Quoi              | Poids         | D'où ça vient                                                                                                                                                                  |
| ----------------- | ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `node.exe`        | 87 Mo         | [Node.js 24.24.0](https://nodejs.org/dist/v24.24.0/), l'original, signé par la fondation OpenJS. Il fait tourner notre code                                                    |
| `cloudflared.exe` | 54 Mo         | [cloudflared 2026.12.2](https://github.com/cloudflare/cloudflared/releases/tag/2026.12.2), l'original, signé par Cloudflare. Il ne sert qu'à « Par Internet »                  |
| `themes`          | 72 Mo         | les images                                                                                                                                                                     |
| `public`          | 33 Mo         | les pages du téléphone et du grand écran, surtout [MediaPipe](https://www.npmjs.com/package/@mediapipe/tasks-vision), de Google : il trouve les visages dans le téléphone même |
| le reste          | moins de 1 Mo | notre code, les scripts d'installation, les licences                                                                                                                           |

### Pendant la fête

- **`node.exe` tourne deux fois.** Le premier surveille et relance le second en cas de panne. Le second parle aux téléphones, et il
  est [enfermé](lib/gardien/droits.mjs) : il ne lit que ses fichiers, n'écrit que dans ton dossier `Trombine`, et ne peut lancer
  aucun programme.
- **Edge** montre le grand écran, dans son profil à part.
- **`cloudflared.exe`** ne tourne que si tu choisis « Par Internet ».
- **`powershell.exe`** lit le pare-feu à l'ouverture, et ouvre « Le Wi-Fi de ce PC » si tu le choisis. L'outil fourni avec Windows
  prépare alors en mémoire [`borne.cs`](borne/borne.cs), que tu peux lire.

« Quitter », touche E, arrête tout cela.

**Quand Trombine va-t-il sur Internet ?** À l'installation et à la mise à jour, sur GitHub, quand tu les demandes. Avec « Par
Internet », chez Cloudflare. Sinon, jamais : il ne cherche même pas de mise à jour tout seul. Edge, lui, reste Edge : il peut
parler à Microsoft, comme d'habitude.

### Vérifier par toi-même

- **Le ZIP, si tu l'as téléchargé à la main.** La [page de la version](https://github.com/jls42/trombine/releases/latest) donne l'empreinte SHA-256
  de chaque fichier. Compare-la à celle du tien :

  ```powershell
  Get-FileHash "$env:USERPROFILE\Downloads\Trombine.zip"
  ```

- **Les deux programmes qui ne sont pas de nous.** La réponse doit être `Valid`, avec le nom de l'auteur :

  ```powershell
  Get-ChildItem "$env:LOCALAPPDATA\Programs\Trombine\programme\*.exe" | Get-AuthenticodeSignature | Format-List Status, SignerCertificate
  ```

- **La règle de pare-feu** :

  ```powershell
  Get-NetFirewallRule -DisplayName Trombine
  ```

- **Le refaire toi-même.** Le ZIP publié est assemblé sur le PC de l'auteur, avec [`construire.sh`](construire.sh). Tu peux lancer le
  même script depuis ce dépôt. Il refuse un Node.js ou un cloudflared dont l'empreinte n'est pas l'officielle.
- **Les essais.** À chaque changement, une machine Windows neuve installe Trombine, le lance, le malmène, le met à jour et le
  désinstalle : [le script](outils/essai-windows.ps1), et [ses passages](https://github.com/jls42/trombine/actions/workflows/ci.yml).

### Si ton antivirus réagit

Trombine n'est pas signé par un éditeur connu, et un antivirus peut se méfier d'un programme nouveau. Jusqu'à la version 0.3.2, le
ZIP contenait aussi nos scripts d'essai, qui coupent, relancent et désinstallent le programme : Bitdefender a pris `essai.ps1` pour
un virus. Il ne servait à rien chez toi : il n'y est plus.

Si le tien signale autre chose, n'autorise rien et ne coupe pas ta protection : note le nom du fichier et celui de la menace, et
[dis-le-nous](https://github.com/jls42/trombine/issues).

### Mettre à jour, désinstaller

**Mettre à jour** : menu Démarrer, « Mettre à jour Trombine ». Il compare ton numéro de version à celui publié sur GitHub. S'il est
plus ancien, il refait l'installation ci-dessus. Les photos et les réglages ne bougent pas.

**Désinstaller** : Paramètres, « Applications installées », « Trombine ». Si tu as des photos, il demande quoi en faire, et les garde
si tu ne réponds rien.

## Sous Linux

La même chose, en plus simple : tout va dans ton dossier personnel, et l'installation ne demande jamais de mot de passe.

### Ce qu'il faut

- **Un PC 64 bits (x86-64)**, avec un système de moins de huit ans environ (glibc 2.28 ou plus récente).
- **`curl` ou `wget`**, pour l'installer, le mettre à jour et le lancer. Presque tous les systèmes ont l'un ou l'autre ; Ubuntu a `wget`.
- **Chrome, Edge ou Chromium**, de préférence : le grand écran s'y ouvre tout de suite en plein écran. Sinon, il s'ouvre dans ton
  navigateur habituel. Essayé dans Firefox : la touche F met en plein écran.
- **NetworkManager**, seulement pour « Le Wi-Fi de ce PC ». Ubuntu et Fedora s'en servent d'origine. La carte Wi-Fi devient alors la
  borne : pendant ce temps, elle ne relie plus le PC à un autre Wi-Fi.

Le 14 décembre 2026, la version 0.3.7 a été installée, lancée et désinstallée sur Ubuntu 22.04, 24.04 et 26.04, Debian 12 et 13, Fedora 45,
openSUSE Leap 15.6 et Arch, tous neufs. C'étaient des conteneurs, sans écran ni Wi-Fi. Sur un vrai PC, il a été essayé sous Ubuntu 24.04.

### La ligne à coller, sous Linux

```bash
curl -fsSL https://github.com/jls42/trombine/releases/latest/download/installer.sh | bash
```

| Morceau      | Ce qu'il fait                                                                               |
| ------------ | ------------------------------------------------------------------------------------------- |
| `curl -fsSL` | télécharge un texte, sans bavardage, en suivant les redirections ; s'arrête en cas d'erreur |
| l'adresse    | le script d'installation de la dernière version, publié sur GitHub                          |
| `\|`         | donne ce texte à la commande suivante                                                       |
| `bash`       | l'exécute, comme si tu l'avais tapé toi-même                                                |

Sans `curl`, `wget -qO-` fait la même chose, avec la même adresse.

**Pour le lire sans le lancer**, remplace `bash` par `less` : il s'affiche, et rien ne s'exécute. Il est aussi
[dans ce dépôt](linux/installer.sh).

### Ce que fait le script

1. Il vérifie que c'est bien un Linux 64 bits.
2. Il télécharge `Trombine-linux.tar.gz` depuis GitHub, environ 165 Mo, dans un dossier temporaire qu'il efface à la fin. Lancé depuis un
   dossier déjà extrait, il ne télécharge rien.
3. Il arrête Trombine s'il tourne déjà, et aucun autre programme.
4. Il copie le programme dans `~/.local/share/trombine`.
5. Il pose quatre icônes dans le menu, et la commande `trombine`.

Il ne demande jamais de mot de passe. Si `ufw` est allumé, c'est l'écran d'accueil qui te le signale, au moment de relier un téléphone.

### Ce qui est posé dans ton dossier personnel

| Où                                  | Quoi                                                                                            | À la désinstallation                    |
| ----------------------------------- | ----------------------------------------------------------------------------------------------- | --------------------------------------- |
| `~/.local/share/trombine`           | le programme, environ 280 Mo, et un profil de navigateur à part, pour ne pas toucher au tien    | enlevé                                  |
| `~/.local/share/applications`       | quatre icônes : ouvrir, voir les photos, mettre à jour, désinstaller                            | enlevées                                |
| `~/.local/share/icons/trombine.png` | leur image                                                                                      | enlevée                                 |
| `~/.local/bin/trombine`             | la commande `trombine`, un simple lien                                                          | enlevée                                 |
| `~/Trombine`                        | au premier lancement : les photos, les réglages et un journal ([le détail](CONFIDENTIALITE.md)) | reste, sauf si tu demandes de l'effacer |

Le programme contient les mêmes choses que sous Windows : [Node.js 24.24.0](https://nodejs.org/dist/v24.24.0/) (122 Mo), l'original ;
[cloudflared 2026.12.2](https://github.com/cloudflare/cloudflared/releases/tag/2026.12.2) (39 Mo), l'original aussi ; les images, les pages,
et notre code.

### Le pare-feu

Trombine n'y touche pas, et « Par Internet » n'en a pas besoin. S'il est éteint, comme sous Ubuntu d'origine, tu n'as rien à faire. S'il est allumé, il faut laisser les téléphones joindre les ports 8420
et 8421.

**Avec `ufw`** (Ubuntu, Debian), où `sudo ufw status` dit s'il est actif :

```bash
for r in 192.168.0.0/16 10.0.0.0/8 172.16.0.0/12; do sudo ufw allow proto tcp from $r to any port 8420,8421; done
```

Ces trois plages sont celles des réseaux privés : la box, le partage de connexion d'un téléphone, le Wi-Fi de ce PC. Une adresse
d'Internet n'en fait jamais partie. Pour refermer, la même ligne avec `delete` :

```bash
for r in 192.168.0.0/16 10.0.0.0/8 172.16.0.0/12; do sudo ufw delete allow proto tcp from $r to any port 8420,8421; done
```

**Avec `firewalld`** (Fedora, openSUSE), cela dépend de la façon de relier les téléphones :

- **Le même Wi-Fi, sous Fedora Workstation** : rien à faire, ces ports sont déjà ouverts.
- **Le même Wi-Fi, ailleurs** : `sudo firewall-cmd --permanent --add-port=8420-8421/tcp`
- **« Le Wi-Fi de ce PC »**, partout : `sudo firewall-cmd --permanent --zone=nm-shared --add-port=8420-8421/tcp`

Puis `sudo firewall-cmd --reload`. Pour refermer, remplace `--add-port` par `--remove-port`, et recharge de la même façon.

Ces règles ont été essayées avec un faux téléphone, sur un réseau simulé : la page est bloquée avant, s'ouvre après, et se referme quand on
les retire. « Par Internet » n'en a pas besoin.

### Pendant la fête, sous Linux

- **`node` tourne deux fois**, comme sous Windows : l'un surveille, l'autre parle aux téléphones, et il est
  [enfermé](lib/gardien/droits.mjs).
- **Ton navigateur** montre le grand écran.
- **`cloudflared`** ne tourne que si tu choisis « Par Internet », et **`borne.sh`** que si tu choisis « Le Wi-Fi de ce PC ».

« Quitter », touche E, arrête tout cela. Fermer la fenêtre du navigateur ne suffit pas.

### Vérifier, sous Linux

- **Le fichier, si tu l'as téléchargé à la main.** Compare son empreinte à celle de la
  [page de la version](https://github.com/jls42/trombine/releases/latest) :

  ```bash
  sha256sum Trombine-linux.tar.gz
  ```

- **Les essais.** À chaque changement, une machine Ubuntu neuve installe Trombine, le lance, l'arrête brutalement, le met à jour et le
  désinstalle : [le script](outils/essai-linux.sh), et [ses passages](https://github.com/jls42/trombine/actions/workflows/ci.yml).

### Mettre à jour, désinstaller, sous Linux

Par les icônes du menu, ou dans un terminal :

| Pour                           | La commande                                         |
| ------------------------------ | --------------------------------------------------- |
| ouvrir                         | `~/.local/bin/trombine`                             |
| voir le dossier des photos     | `~/.local/bin/trombine --dossier`                   |
| mettre à jour                  | `~/.local/bin/trombine --mettre-a-jour`             |
| fermer                         | `~/.local/bin/trombine --arreter`                   |
| désinstaller                   | `~/.local/bin/trombine --desinstaller`              |
| connaître la version installée | `cat ~/.local/share/trombine/programme/version.txt` |

Après ta prochaine ouverture de session, `trombine` tout court suffit en général.

**Mettre à jour** réinstalle la dernière version, même si tu l'as déjà. Trombine se ferme : rouvre-le ensuite. Les photos et les réglages
ne bougent pas.

**Désinstaller** garde tes photos, sauf si tu écris `EFFACER` quand il te le demande. Si tu avais ouvert le pare-feu, pense à le refermer.

### S'il ne s'ouvre pas

- **« Le programme ne s'ouvre pas »** : `curl` manque peut-être. Sinon, le journal dit pourquoi : `~/Trombine/journal.log`.
- **Le QR code s'affiche, mais la page ne s'ouvre pas sur le téléphone** : c'est souvent le [pare-feu](#le-pare-feu), ou un téléphone qui n'est
  pas sur le même Wi-Fi.
