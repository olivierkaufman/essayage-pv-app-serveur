require('dotenv').config();

const { creerApp } = require('./src/app');
const { modeDemo } = require('./src/fashn');

const port = process.env.PORT || 3000;

creerApp().listen(port, () => {
  console.log(`Serveur d'essayage sur le port ${port}${modeDemo() ? ' (mode démo : pas de clé FASHN)' : ''}`);
});
