// Tests de l'API en mode démo (aucun appel à FASHN).
const { test, before, after } = require('node:test');
const assert = require('node:assert');

delete process.env.FASHN_API_KEY;
process.env.APP_KEY = 'cle-de-test';
process.env.MAX_ESSAYAGES_PAR_IP_PAR_JOUR = '2';

const { creerApp } = require('../src/app');

let serveur;
let base;
const entetes = { 'X-App-Key': 'cle-de-test' };

before(async () => {
  serveur = creerApp().listen(0);
  await new Promise((r) => serveur.once('listening', r));
  base = `http://127.0.0.1:${serveur.address().port}`;
});

after(() => serveur.close());

function photo() {
  const form = new FormData();
  // Un JPEG minimal suffit : en mode démo, la photo n'est pas analysée.
  form.append('photo', new Blob([Buffer.from([0xff, 0xd8, 0xff, 0xd9])], { type: 'image/jpeg' }), 'moi.jpg');
  return form;
}

test('santé : répond et signale le mode démo', async () => {
  const r = await fetch(`${base}/api/sante`);
  assert.strictEqual(r.status, 200);
  assert.strictEqual((await r.json()).modeDemo, true);
});

test('catalogue : refusé sans la clé de l’app', async () => {
  const r = await fetch(`${base}/api/vetements`);
  assert.strictEqual(r.status, 401);
});

test('catalogue : liste les vêtements avec des URL de photos', async () => {
  const r = await fetch(`${base}/api/vetements`, { headers: entetes });
  const liste = await r.json();
  assert.ok(liste.length >= 3);
  assert.match(liste[0].photo, /^http:\/\/127\.0\.0\.1:\d+\/vetements\/.+\.jpg$/);
  const img = await fetch(liste[0].photo);
  assert.strictEqual(img.status, 200);
});

test('essayage : vêtement inconnu refusé', async () => {
  const form = photo();
  form.append('vetementId', 'nexistepas');
  const r = await fetch(`${base}/api/essayages`, { method: 'POST', headers: entetes, body: form });
  assert.strictEqual(r.status, 400);
});

test('essayage : cycle complet en mode démo, puis limite par client', async () => {
  const form = photo();
  form.append('vetementId', 'v01');
  const r = await fetch(`${base}/api/essayages`, { method: 'POST', headers: entetes, body: form });
  assert.strictEqual(r.status, 202);
  const { id } = await r.json();

  const enCours = await (await fetch(`${base}/api/essayages/${id}`, { headers: entetes })).json();
  assert.strictEqual(enCours.statut, 'en_cours');

  await new Promise((res) => setTimeout(res, 3100));
  const fini = await (await fetch(`${base}/api/essayages/${id}`, { headers: entetes })).json();
  assert.strictEqual(fini.statut, 'termine');
  assert.match(fini.image, /janet-pompom-nil\.jpg$/);

  // 2e essai accepté, 3e refusé (limite de test : 2 par jour).
  const f2 = photo();
  f2.append('vetementId', 'v02');
  assert.strictEqual((await fetch(`${base}/api/essayages`, { method: 'POST', headers: entetes, body: f2 })).status, 202);
  const f3 = photo();
  f3.append('vetementId', 'v03');
  assert.strictEqual((await fetch(`${base}/api/essayages`, { method: 'POST', headers: entetes, body: f3 })).status, 429);
});
