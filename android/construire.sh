#!/bin/bash
# Assemble l'appli Android, sans Gradle : ressources, Java, programme, signature.
#
#   android/construire.sh <arm64-v8a|x86_64> <node> <sortie.apk>
#
#   node      un dossier avec « libnode.so » (l'exécutable) et « lib/ » (ses bibliothèques, sous leur vrai nom)
#   SDK       le SDK d'Android ; CLE et CLE_SECRET, le magasin de clés et le fichier de son mot de passe
set -euo pipefail
cd "$(dirname "$0")/.."
ABI=$1; NODE=$2; SORTIE=$3
OUTILS="$SDK/build-tools/36.1.0"; PLATEFORME="$SDK/platforms/android-36/android.jar"
T=$(mktemp -d); trap 'rm -r "$T"' EXIT
VERSION=$(sed -n 's/.*"version": "\(.*\)".*/\1/p' package.json)
NUMERO=${NUMERO:-1}
ESSAI=${ESSAI:+--debug-mode} # une variante qu'on peut malmener par « adb run-as », jamais livrée

mkdir -p "$T/charge/programme" "$T/assets" "$T/classes" "$T/apk/lib/$ABI" "$T/gen"
cp -r serveur.mjs package.json lib public themes LICENSE "$T/charge/programme/"
cp -r "$NODE/lib" "$T/charge/node"
(cd "$T/charge" && zip -qr -9 "$T/assets/charge.zip" .)
sha256sum "$T/assets/charge.zip" | cut -c1-16 | tr -d '\n' > "$T/assets/version.txt"
cp "$NODE/libnode.so" "$T/apk/lib/$ABI/"

"$OUTILS/aapt2" compile --dir android/res -o "$T/res.zip"
"$OUTILS/aapt2" link $ESSAI -o "$T/base.apk" -I "$PLATEFORME" --manifest android/AndroidManifest.xml --java "$T/gen" \
  --min-sdk-version 30 --target-sdk-version 34 --version-code "$NUMERO" --version-name "$VERSION" -A "$T/assets" -0 zip "$T/res.zip"
find android/java "$T/gen" -name '*.java' > "$T/sources"
javac -Xlint:all,-options,-deprecation -Werror --release 17 -encoding UTF-8 -cp "$PLATEFORME" -d "$T/classes" @"$T/sources"
find "$T/classes" -name '*.class' > "$T/classes.liste"
"$OUTILS/d8" --release --min-api 30 --lib "$PLATEFORME" --output "$T/apk" @"$T/classes.liste"
cp "$T/base.apk" "$T/appli.apk"
(cd "$T/apk" && zip -qr -1 "$T/appli.apk" classes.dex lib)
"$OUTILS/zipalign" -f -P 16 4 "$T/appli.apk" "$T/alignee.apk"
"$OUTILS/apksigner" sign --ks "$CLE" --ks-pass "file:$CLE_SECRET" --min-sdk-version 30 --out "$SORTIE" "$T/alignee.apk"
"$OUTILS/apksigner" verify --min-sdk-version 30 "$SORTIE"
ls -l "$SORTIE"
