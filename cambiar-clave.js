// Le pone una clave nueva a una cuenta.
// Uso en el servidor:  cd ~/cajaviva && node cambiar-clave.js USUARIO CLAVE_NUEVA
process.removeAllListeners('warning');
const bcrypt = require('bcryptjs');
const db = require('./db');
const [usuario, clave] = process.argv.slice(2);
if (!usuario || !clave) { console.log('Uso: node cambiar-clave.js USUARIO CLAVE_NUEVA'); process.exit(1); }
if (clave.length < 6) { console.log('La clave tiene que tener al menos 6 caracteres.'); process.exit(1); }
const r = db.prepare('UPDATE users SET password_hash = ? WHERE username = ?').run(bcrypt.hashSync(clave, 10), usuario);
console.log(r.changes ? 'Listo: la cuenta "' + usuario + '" ya entra con la clave nueva.' : 'No encontré el usuario "' + usuario + '".');
