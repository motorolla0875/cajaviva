// Lista las cuentas con plan "libre" (gratis para siempre, todo habilitado).
// Uso en el servidor:  cd ~/cajaviva && node libres.js
process.removeAllListeners('warning');
const { DatabaseSync } = require('node:sqlite');
const db = new DatabaseSync(__dirname + '/cajaviva.db');
const filas = db.prepare(`SELECT u.username AS usuario, n.nombre AS negocio, n.rubro,
  date(u.created_at,'-3 hours') AS creada,
  (SELECT COUNT(*) FROM productos p WHERE p.user_id=u.id) AS productos,
  (SELECT COUNT(*) FROM ventas v WHERE v.user_id=u.id) AS ventas
  FROM users u LEFT JOIN negocio n ON n.user_id=u.id
  WHERE u.plan='libre' AND u.username IS NOT NULL
  ORDER BY ventas DESC, productos DESC`).all();
console.log('\nCuentas libres (todo habilitado): ' + filas.length);
console.table(filas);
