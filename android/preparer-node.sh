#!/bin/bash
# Node pour Android, tiré des paquets de Termux : android/preparer-node.sh <aarch64|x86_64> <dossier des .deb> <sortie>
#
# L'exécutable s'appelle « libnode.so » : Android n'installe, et ne laisse lancer, que ce qui porte un nom de bibliothèque. Ses
# bibliothèques gardent leur vrai nom. Le seul changement est le chemin où il les cherche, remplacé à longueur égale : un outil
# comme patchelf déplace des morceaux du fichier, et Node plante au lancement.
set -euo pipefail
PAQUETS=$2; SORTIE=$3; T=$(mktemp -d); trap 'rm -r "$T"' EXIT
echo "Node pour $1"
for paquet in "$PAQUETS"/*.deb; do dpkg-deb -x "$paquet" "$T"; done
U="$T/data/data/com.termux/files/usr"
mkdir -p "$SORTIE/lib"
cp "$(readlink -f "$U/bin/node")" "$SORTIE/libnode.so"
prendre() {
  local fichier=$1 nom
  for nom in $(readelf -d "$fichier" | sed -n 's/.*(NEEDED).*\[\(.*\)\]/\1/p'); do
    if [[ -e "$U/lib/$nom" && ! -e "$SORTIE/lib/$nom" ]]; then
      cp "$(readlink -f "$U/lib/$nom")" "$SORTIE/lib/$nom"
      prendre "$SORTIE/lib/$nom"
    fi
  done
}
prendre "$SORTIE/libnode.so"
chmod -R u+rwX,go+rX "$SORTIE"; chmod 755 "$SORTIE/libnode.so"
python3 -I - "$SORTIE/libnode.so" "$SORTIE"/lib/* <<'PY'
import sys
AVANT = b"/data/data/com.termux/files/usr/lib\0"
APRES = b"/data/data/org.jls42.trombine/n\0".ljust(len(AVANT), b"\0")  # voir Paquet.java
for chemin in sys.argv[1:]:
    with open(chemin, "rb") as fichier: octets = fichier.read()
    with open(chemin, "wb") as fichier: fichier.write(octets.replace(b"\0" + AVANT, b"\0" + APRES))
PY
readelf -d "$SORTIE/libnode.so" | grep RUNPATH
