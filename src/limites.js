// Garde-fous contre les abus et les dépenses imprévues.
// Compteurs en mémoire : ils repartent à zéro au redémarrage du serveur (suffisant pour démarrer).

const parIp = new Map(); // ip -> { jour, nombre }
let compteurJour = { jour: '', nombre: 0 };

function aujourdhui() {
  return new Date().toISOString().slice(0, 10);
}

function entier(nom, defaut) {
  const n = parseInt(process.env[nom], 10);
  return Number.isFinite(n) && n >= 0 ? n : defaut;
}

/** Vérifie les limites et compte l'essayage. Renvoie un message d'erreur, ou null si c'est autorisé. */
function verifierEtCompter(ip) {
  const jour = aujourdhui();
  const maxParIp = entier('MAX_ESSAYAGES_PAR_IP_PAR_JOUR', 15);
  const maxParJour = entier('MAX_ESSAYAGES_PAR_JOUR', 200);

  if (compteurJour.jour !== jour) compteurJour = { jour, nombre: 0 };
  const client = parIp.get(ip);
  const nombreClient = client && client.jour === jour ? client.nombre : 0;

  if (compteurJour.nombre >= maxParJour) {
    return 'Le salon d’essayage a atteint sa limite du jour. Revenez demain !';
  }
  if (nombreClient >= maxParIp) {
    return `Vous avez atteint la limite de ${maxParIp} essayages pour aujourd’hui.`;
  }

  compteurJour.nombre += 1;
  parIp.set(ip, { jour, nombre: nombreClient + 1 });
  return null;
}

function statistiques() {
  return { jour: compteurJour.jour || aujourdhui(), essayages: compteurJour.nombre };
}

module.exports = { verifierEtCompter, statistiques };
