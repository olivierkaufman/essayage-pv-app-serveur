// Catalogue des vêtements.
// Pour l'instant un fichier JSON ; il passera dans MySQL avec le back-office.

const fs = require('node:fs');
const path = require('node:path');

const FICHIER = path.join(__dirname, '..', 'data', 'vetements.json');
const DOSSIER_PHOTOS = path.join(__dirname, '..', 'public', 'vetements');

// Catégories de l'app → catégories attendues par FASHN.
const CATEGORIE_FASHN = {
  haut: 'tops',
  veste: 'tops',
  bas: 'bottoms',
  robe: 'one-pieces',
};

function lireCatalogue() {
  return JSON.parse(fs.readFileSync(FICHIER, 'utf8'));
}

function trouverVetement(id) {
  return lireCatalogue().find((v) => v.id === id) || null;
}

/** Photo du vêtement en data URI, pour l'envoyer à FASHN même si le serveur n'est pas public. */
function photoEnDataUri(vetement) {
  const chemin = path.join(DOSSIER_PHOTOS, path.basename(vetement.photo));
  const ext = path.extname(chemin).slice(1).toLowerCase();
  const mime = ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'image/jpeg';
  return `data:${mime};base64,${fs.readFileSync(chemin).toString('base64')}`;
}

module.exports = { lireCatalogue, trouverVetement, photoEnDataUri, CATEGORIE_FASHN };
