// Lista las cuentas que pueden usar todo sin pagar (libre, pro o prueba vigente).
// Uso en el servidor:  cd ~/cajaviva && node libres.js
process.removeAllListeners('warning');
const { DatabaseSync } = require('node:sqlite');
const db = new DatabaseSync(__dirname + '/cajaviva.db');
const filas = db.prepare(`SELECT u.username AS usuario, u.email, u.plan,
  CASE WHEN u.plan='prueba' THEN date(u.plan_trial_ends_at,'-3 hours') END AS prueba_hasta,
  n.nombre AS negocio, n.rubro, date(u.created_at,'-3 hours') AS creada,
  (SELECT COUNT(*) FROM productos p WHERE p.user_id=u.id) AS productos,
  (SELECT COUNT(*) FROM ventas v WHERE v.user_id=u.id) AS ventas
  FROM users u LEFT JOIN negocio n ON n.user_id=u.id
  WHERE u.username IS NOT NULL
    AND (u.plan IN ('libre','pro') OR (u.plan='prueba' AND u.plan_trial_ends_at > datetime('now')))
  ORDER BY u.plan, ventas DESC`).all();
console.log('\nCuentas con todo habilitado: ' + filas.length);
console.table(filas);
console.log('\nTodas las cuentas por plan:');
console.table(db.prepare(`SELECT COALESCE(plan,'-') AS plan, COUNT(*) AS cuentas FROM users WHERE username IS NOT NULL GROUP BY plan`).all());
