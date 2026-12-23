#!/usr/bin/env bash
# Assemble tout ce qui se publie, dans dist/ :
#
#   Trombine/, Trombine.zip       pour Windows ; le dossier se copie aussi sur une clé USB
#   Trombine-linux.tar.gz         pour Linux
#   installer.ps1, installer.sh   l'installation en une ligne, pour l'un et pour l'autre
#
# La première fois, télécharge Node.js et cloudflared (le passage par Internet), et vérifie leurs empreintes.
set -euo pipefail

cd "$(dirname "$0")"
VERSION=$(sed -n 's/^  "version": "\(.*\)",$/\1/p' package.json)
NODE="v24.24.0"
TUNNEL="2026.12.2"
CACHE="${XDG_CACHE_HOME:-$HOME/.cache}/trombine"
WINDOWS="dist/Trombine"
LINUX="dist/linux/Trombine"

# telecharger <adresse> <fichier du cache> <empreinte sha256>
telecharger() {
  local adresse=$1 nom=$2 empreinte=$3
  local fichier="$CACHE/$nom"
  [[ -f "$fichier" ]] && return
  echo "Téléchargement de $nom…"
  mkdir -p "$(dirname "$fichier")"
  curl --proto '=https' -fsSL -o "$fichier.tmp" "$adresse"
  echo "$empreinte  $fichier.tmp" | sha256sum -c --quiet || { echo "Empreinte incorrecte : $adresse" >&2; exit 1; }
  mv "$fichier.tmp" "$fichier"
}

# Ce que les deux systèmes ont en commun.
copier_le_programme() {
  local vers=$1
  mkdir -p "$vers/borne"
  cp gardien.mjs serveur.mjs "$vers/"
  cp -r lib public themes "$vers/"
  cp windows/LICENCE-Node.txt windows/LICENCE-cloudflared.txt "$vers/"
  echo "$VERSION" > "$vers/version.txt"
}

telecharger "https://nodejs.org/dist/$NODE/win-x64/node.exe" "$NODE/node.exe" \
  48d1892809ac34d21aed7b21b3fbf6d6a4273b34a6637215e02f2d8fcefcb38e
telecharger "https://nodejs.org/dist/$NODE/node-$NODE-linux-x64.tar.xz" "$NODE/linux.tar.xz" \
  e18f625c59096773a08eabc889e41a9b44a265478ca3ad36441b66f8216dde17
CLOUDFLARED="https://github.com/cloudflare/cloudflared/releases/download/$TUNNEL/cloudflared"
telecharger "$CLOUDFLARED-windows-amd64.exe" "cloudflared-$TUNNEL.exe" \
  6957105acaf646bd45a85f651057bde93738a7124dc41d6324f8abfe530a7264
telecharger "$CLOUDFLARED-linux-amd64" "cloudflared-$TUNNEL-linux" \
  758796d8fdea3c095a6899865e50a7a80b99d12d63a6e0e881ac14dcb1da51c2

rm -rf dist

# --- Windows : des fins de ligne CRLF
en_crlf() {
  local de=$1 vers=$2
  sed 's/$/\r/' "$de" > "$vers"
}
PROGRAMME="$WINDOWS/programme"
copier_le_programme "$PROGRAMME"
cp "$CACHE/$NODE/node.exe" "$PROGRAMME/"
cp "$CACHE/cloudflared-$TUNNEL.exe" "$PROGRAMME/cloudflared.exe"
convert docs/logo.png -define icon:auto-resize=256,64,48,32,16 "$PROGRAMME/icone.ico"
for fichier in INSTALLER DEMARRER DOSSIER METTRE-A-JOUR DESINSTALLER; do
  en_crlf "windows/$fichier.cmd" "$WINDOWS/$fichier.cmd"
done
for fichier in lancer.cmd dire.ps1 commun.ps1 installation.ps1 desinstallation.ps1 mise-a-jour.ps1; do
  en_crlf "windows/$fichier" "$PROGRAMME/$fichier"
done
# Les scripts d'essai n'y vont pas : ils coupent, relancent et désinstallent, et un antivirus les prend pour un virus.
for fichier in borne.ps1 borne.cs pare-feu.ps1; do en_crlf "borne/$fichier" "$PROGRAMME/borne/$fichier"; done
cp windows/CLAUDE.md GUIDE.pdf AFFICHETTE.pdf "$WINDOWS/"
(cd dist && zip -qr Trombine.zip Trombine)

# --- Linux
PROGRAMME="$LINUX/programme"
copier_le_programme "$PROGRAMME"
tar -xJf "$CACHE/$NODE/linux.tar.xz" -C "$PROGRAMME" --strip-components=2 "node-$NODE-linux-x64/bin/node"
install -m 755 "$CACHE/cloudflared-$TUNNEL-linux" "$PROGRAMME/cloudflared"
cp borne/borne.sh "$PROGRAMME/borne/"
convert docs/logo.png -resize 256x256 "$PROGRAMME/icone.png"
install -m 755 linux/trombine linux/lancer.sh linux/desinstaller.sh linux/installer.sh "$LINUX/"
cp GUIDE.pdf AFFICHETTE.pdf "$LINUX/"
tar -czf dist/Trombine-linux.tar.gz -C dist/linux Trombine
rm -r dist/linux

# --- À publier à côté des deux
en_crlf windows/installer.ps1 dist/installer.ps1
cp linux/installer.sh GUIDE.pdf AFFICHETTE.pdf dist/
echo "$VERSION" > dist/version.txt
du -sh "$WINDOWS" dist/Trombine.zip dist/Trombine-linux.tar.gz
