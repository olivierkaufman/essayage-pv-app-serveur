const path = require('node:path');
const crypto = require('node:crypto');
const express = require('express');
const multer = require('multer');

const { lireCatalogue, trouverVetement, photoEnDataUri, CATEGORIE_FASHN } = require('./catalogue');
const fashn = require('./fashn');
const { verifierEtCompter, statistiques } = require('./limites');

// La photo de la cliente reste en mémoire le temps de l'envoi à FASHN : elle n'est jamais écrite sur le disque.
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 12 * 1024 * 1024, files: 1 },
  fileFilter: (_req, fichier, ok) => ok(null, /^image\/(jpeg|png|webp|heic|heif)$/.test(fichier.mimetype)),
});

// Essayages simulés du mode démo : id -> { vetementId, pret }
const essaisDemo = new Map();

function creerApp() {
  const app = express();
  app.set('trust proxy', 1); // Hostinger est derrière un proxy : on récupère la vraie IP du client (un seul relais, pour ne pas être trompé).
  app.disable('x-powered-by');

  app.use('/vetements', express.static(path.join(__dirname, '..', 'public', 'vetements'), { maxAge: '7d' }));

  // Clé partagée avec l'app : évite que n'importe qui utilise l'API (et le crédit FASHN).
  function verifierCleApp(req, res, next) {
    const attendue = process.env.APP_KEY;
    if (attendue && req.get('X-App-Key') !== attendue) {
      return res.status(401).json({ erreur: 'Accès refusé.' });
    }
    next();
  }

  app.get('/api/sante', (_req, res) => {
    res.json({ ok: true, modeDemo: fashn.modeDemo(), ...statistiques() });
  });

  app.get('/api/vetements', verifierCleApp, (req, res) => {
    const base = `${req.protocol}://${req.get('host')}`;
    res.json(
      lireCatalogue().map((v) => ({
        id: v.id,
        nom: v.nom,
        categorie: v.categorie,
        photo: `${base}/vetements/${encodeURIComponent(v.photo)}`,
        urlFiche: v.urlFiche,
      })),
    );
  });

  // Lance un essayage : photo de la cliente (champ "photo") + identifiant du vêtement (champ "vetementId").
  app.post('/api/essayages', verifierCleApp, upload.single('photo'), async (req, res) => {
    const vetement = trouverVetement(req.body?.vetementId);
    if (!vetement) return res.status(400).json({ erreur: 'Vêtement inconnu.' });
    if (!req.file) return res.status(400).json({ erreur: 'Photo manquante ou format non accepté.' });

    const refus = verifierEtCompter(req.ip);
    if (refus) return res.status(429).json({ erreur: refus });

    if (fashn.modeDemo()) {
      const id = `demo-${crypto.randomUUID()}`;
      essaisDemo.set(id, { vetementId: vetement.id, pret: Date.now() + 3000 });
      return res.status(202).json({ id, modeDemo: true });
    }

    try {
      const photoCliente = `data:${req.file.mimetype};base64,${req.file.buffer.toString('base64')}`;
      const id = await fashn.lancerEssayage({
        photoCliente,
        photoVetement: photoEnDataUri(vetement),
        categorie: CATEGORIE_FASHN[vetement.categorie],
      });
      res.status(202).json({ id });
    } catch (e) {
      console.error(e);
      res.status(502).json({ erreur: 'Le service d’essayage n’a pas répondu. Réessayez dans un instant.' });
    }
  });

  // État d'un essayage : { statut: 'en_cours' | 'termine' | 'echec', image?, erreur? }
  app.get('/api/essayages/:id', verifierCleApp, async (req, res) => {
    const { id } = req.params;

    if (id.startsWith('demo-')) {
      const essai = essaisDemo.get(id);
      if (!essai) return res.status(404).json({ erreur: 'Essayage introuvable.' });
      if (Date.now() < essai.pret) return res.json({ statut: 'en_cours' });
      const vetement = trouverVetement(essai.vetementId);
      const base = `${req.protocol}://${req.get('host')}`;
      return res.json({
        statut: 'termine',
        image: `${base}/vetements/${encodeURIComponent(vetement.photo)}`,
        modeDemo: true,
      });
    }

    try {
      const etat = await fashn.etatEssayage(id);
      if (etat.statut === 'completed') return res.json({ statut: 'termine', image: etat.image });
      if (etat.statut === 'failed') {
        return res.json({ statut: 'echec', erreur: messageErreur(etat.erreur) });
      }
      res.json({ statut: 'en_cours' });
    } catch (e) {
      console.error(e);
      res.status(502).json({ erreur: 'Impossible de suivre l’essayage pour le moment.' });
    }
  });

  app.use((err, _req, res, _next) => {
    if (err instanceof multer.MulterError) {
      return res.status(400).json({ erreur: 'Photo trop lourde (12 Mo maximum).' });
    }
    console.error(err);
    res.status(500).json({ erreur: 'Erreur du serveur.' });
  });

  return app;
}

function messageErreur(brut) {
  if (brut && /pose/i.test(brut)) {
    return 'Nous ne voyons pas bien la silhouette. Reprenez une photo de face, en buste ou en pied.';
  }
  return 'L’essayage n’a pas abouti. Essayez avec une autre photo.';
}

module.exports = { creerApp };
