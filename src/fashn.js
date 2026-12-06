// Appels à l'API FASHN (essayage virtuel).
// Doc : https://docs.fashn.ai/api-reference/tryon-v1-6

const BASE = 'https://api.fashn.ai/v1';

function cle() {
  return process.env.FASHN_API_KEY || '';
}

/** Sans clé FASHN, le serveur tourne en mode démo : aucun appel payant, résultat simulé. */
function modeDemo() {
  return !cle();
}

async function appeler(chemin, options = {}) {
  const reponse = await fetch(`${BASE}${chemin}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${cle()}`,
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });
  const corps = await reponse.json().catch(() => ({}));
  if (!reponse.ok) {
    const message = corps?.error?.message || corps?.message || `HTTP ${reponse.status}`;
    throw new Error(`FASHN : ${message}`);
  }
  return corps;
}

/** Lance un essayage. Renvoie l'identifiant de la prédiction FASHN. */
async function lancerEssayage({ photoCliente, photoVetement, categorie }) {
  const corps = await appeler('/run', {
    method: 'POST',
    body: JSON.stringify({
      model_name: 'tryon-v1.6',
      inputs: {
        model_image: photoCliente,
        garment_image: photoVetement,
        category: categorie || 'auto',
        mode: process.env.FASHN_MODE || 'balanced',
        garment_photo_type: 'auto',
        num_samples: 1,
        output_format: 'jpeg',
        return_base64: false,
        moderation_level: 'permissive',
      },
    }),
  });
  if (corps.error) throw new Error(`FASHN : ${corps.error.message || corps.error}`);
  return corps.id;
}

/** État d'un essayage : starting, in_queue, processing, completed ou failed. */
async function etatEssayage(id) {
  const corps = await appeler(`/status/${encodeURIComponent(id)}`);
  return {
    statut: corps.status,
    image: Array.isArray(corps.output) ? corps.output[0] || null : null,
    erreur: corps.error ? corps.error.message || corps.error.name || 'Erreur' : null,
  };
}

module.exports = { modeDemo, lancerEssayage, etatEssayage };
