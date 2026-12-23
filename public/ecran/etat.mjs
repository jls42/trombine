// Ce que l'écran sait, et qui prévenir quand il l'apprend.
//
// Événements : « liste » (photos ou réglages relus), « retiree » (la photo montrée a disparu),
// « plan » (ce qui est à l'écran a changé, null si c'est vide),
// « signe-de-vie » (le téléphone vient de se relier, ou une photo d'arriver), « vue » (QR code, attente,
// photos), « minuit » (le compte à rebours commence ou s'efface), « invites » (leurs codes viennent d'apparaître, de changer
// ou de disparaître), « image » (l'écran dit autre chose sans avoir changé de plan : une télé qui ne reçoit que des images en
// veut une nouvelle).

const bus = new EventTarget();

export const etat = {
  photos: new Map(), // identifiant -> { id, date, cadre }, de la plus ancienne à la plus récente
  reglages: {},
  tele: false, // vrai sur la page envoyée à une télé : voir tele-recue.mjs
  enAttente: 0,
  visites: 0, // combien de fois le téléphone s'est relié
  qrDemande: true, // au départ, on montre le QR code
  minuit: false, // le compte à rebours est à l'écran : voir scenes/minuit.mjs
};

export const prevenir = (evenement, detail) => bus.dispatchEvent(new CustomEvent(evenement, { detail }));
export const ecouter = (evenement, action) => bus.addEventListener(evenement, (e) => action(e.detail));
