// Carga una tienda de demostración en una cuenta (por defecto "revision"):
//  - 20 productos de ropa con foto
//  - foto a los productos que ya estaban (si se reconocen por el nombre)
//  - ventas inventadas día por día durante el último mes, para que se vean los reportes
// Las ventas de demo se marcan con device_id 'demo': si se corre de nuevo, se borran y se vuelven a crear.
// Fotos: Pexels (licencia libre, uso comercial permitido).
// Uso en el servidor:  cd ~/cajaviva && node demo-ropa.js [usuario]
process.removeAllListeners('warning');
const fs = require('fs');
const path = require('path');
const { v4: uuidv4 } = require('uuid');
const db = require('./db');

const USUARIO = process.argv[2] || 'revision';
const u = db.prepare('SELECT id FROM users WHERE username = ?').get(USUARIO);
if (!u) { console.log('No existe el usuario "' + USUARIO + '".'); process.exit(1); }
try { db.exec('ALTER TABLE productos ADD COLUMN foto_mini TEXT'); } catch (e) {}
const CARPETA = path.join(__dirname, 'public', 'fotos');
if (!fs.existsSync(CARPETA)) fs.mkdirSync(CARPETA, { recursive: true });

const ROPA = [
  ['Remera básica blanca', 12000, 5500, 11671964],
  ['Remera básica negra', 12000, 5500, 8532616],
  ['Pack x3 remeras lisas', 30000, 14000, 2112648],
  ['Camisa de jean intervenida', 34000, 16000, 6059866],
  ['Camisa a cuadros', 28000, 13000, 6995732],
  ['Buzo con capucha azul', 36000, 17000, 37468338],
  ['Buzo polar blanco', 32000, 15000, 11115898],
  ['Campera de jean', 52000, 25000, 16428734],
  ['Campera azul marino', 68000, 33000, 37595197],
  ['Jean clásico azul', 40000, 19000, 4546763],
  ['Jean recto', 42000, 20000, 4109759],
  ['Conjunto jogging', 48000, 22000, 4611657],
  ['Pantalón jogging frisa', 26000, 12000, 31961165],
  ['Vestido estampado', 45000, 21000, 19895978],
  ['Bufanda tejida', 15000, 6000, 19346997],
  ['Pulóver de lana', 38000, 18000, 5710046],
  ['Sweater tejido beige', 40000, 19000, 14641423],
  ['Zapatillas blancas', 70000, 38000, 9660927],
  ['Gorra trucker', 14000, 6000, 26956138],
  ['Medias pack x3', 7000, 3000, 10557901]
];
// fotos para los productos de kiosco que ya estaban, según palabras del nombre
const KIOSCO = [
  [/coca|gaseosa|sprite|fanta|pepsi|cola|seven|7up/i, 37585222],
  [/chocolate|alfajor|bon ?o ?bon|cofler|milka|turr[oó]n/i, 6167332],
  [/papas|chips|lays|snack|palitos|chizito/i, 13060679],
  [/agua|villavicencio|glaciar|eco de los andes/i, 8217434],
  [/galle|oreo|pepitos|criollita|bizcocho/i, 785425],
  [/caramel|gomita|golosina|chicle|beldent|mentita|pastilla/i, 5469044]
];
const OTRA = 28971721;

const url = (id, w) => 'https://images.pexels.com/photos/' + id + '/pexels-photo-' + id + '.jpeg?auto=compress&cs=tinysrgb&w=' + w + '&h=' + w + '&fit=crop';
async function bajar(id, nombre) {
  const r = await fetch(url(id, 800)); if (!r.ok) throw new Error('foto ' + id + ': ' + r.status);
  const m = await fetch(url(id, 240)); if (!m.ok) throw new Error('foto ' + id + ': ' + m.status);
  fs.writeFileSync(path.join(CARPETA, nombre + '.jpg'), Buffer.from(await r.arrayBuffer()));
  fs.writeFileSync(path.join(CARPETA, nombre + '-m.jpg'), Buffer.from(await m.arrayBuffer()));
  return ['/fotos/' + nombre + '.jpg', '/fotos/' + nombre + '-m.jpg'];
}
async function ponerFoto(p, id) {
  [p.foto_url, p.foto_mini].forEach(f => { if (!f) return; const ruta = path.join(CARPETA, path.basename(f)); if (fs.existsSync(ruta)) { try { fs.unlinkSync(ruta); } catch (e) {} } });
  const [g, m] = await bajar(id, uuidv4());
  db.prepare('UPDATE productos SET foto_url = ?, foto_mini = ? WHERE id = ?').run(g, m, p.id);
}

(async () => {
  // 1) productos que ya estaban: foto
  const previos = db.prepare('SELECT * FROM productos WHERE user_id = ? AND activo = 1').all(u.id);
  const nombresRopa = new Set(ROPA.map(r => r[0]));
  for (const p of previos) {
    if (nombresRopa.has(p.nombre)) continue;
    const k = KIOSCO.find(([re]) => re.test(p.nombre));
    await ponerFoto(p, k ? k[1] : OTRA);
    console.log('Foto puesta a:', p.nombre + (k ? '' : ' (foto genérica)'));
  }

  // 2) 20 productos de ropa
  let cat = db.prepare('SELECT id FROM categorias WHERE user_id = ? AND nombre = ?').get(u.id, 'Ropa');
  if (!cat) { cat = { id: uuidv4() }; db.prepare('INSERT INTO categorias (id, user_id, nombre) VALUES (?, ?, ?)').run(cat.id, u.id, 'Ropa'); }
  for (const [nombre, pv, pc, foto] of ROPA) {
    let p = db.prepare('SELECT * FROM productos WHERE user_id = ? AND nombre = ? AND activo = 1').get(u.id, nombre);
    if (!p) {
      const id = uuidv4();
      db.prepare('INSERT INTO productos (id, user_id, categoria_id, nombre, precio_venta, precio_costo, unidad, stock, stock_minimo) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
        .run(id, u.id, cat.id, nombre, pv, pc, 'unidad', 0, 3);
      p = db.prepare('SELECT * FROM productos WHERE id = ?').get(id);
      console.log('Producto nuevo:', nombre);
    }
    await ponerFoto(p, foto);
  }

  // 3) ventas de demo: se borran las anteriores y se arman 30 días
  const viejas = db.prepare("SELECT id FROM ventas WHERE user_id = ? AND device_id = 'demo'").all(u.id);
  for (const v of viejas) { db.prepare('DELETE FROM venta_items WHERE venta_id = ?').run(v.id); db.prepare('DELETE FROM ventas WHERE id = ?').run(v.id); }

  const prods = db.prepare('SELECT * FROM productos WHERE user_id = ? AND activo = 1').all(u.id);
  const peso = p => (nombresRopa.has(p.nombre) ? 3 : 1) * (p.precio_venta > 50000 ? 0.5 : 1);
  const bolsa = []; prods.forEach(p => { for (let i = 0; i < Math.round(peso(p) * 2); i++) bolsa.push(p); });
  const azar = a => a[Math.floor(Math.random() * a.length)];
  const MEDIOS = ['efectivo', 'efectivo', 'efectivo', 'transferencia', 'transferencia', 'mercadopago', 'credito'];
  const vendidos = {};
  const hoy = new Date(Date.now() - 3 * 3600e3); // hora argentina
  let nVentas = 0, totalMes = 0;
  for (let d = 29; d >= 0; d--) {
    const dia = new Date(hoy.getTime() - d * 86400e3);
    const fecha = dia.toISOString().slice(0, 10);
    const finde = [0, 6].includes(dia.getUTCDay());
    const cuantas = Math.round((finde ? 9 : 5) + Math.random() * 7 + (29 - d) / 6); // crece un poco a lo largo del mes
    for (let i = 0; i < cuantas; i++) {
      const items = []; const usados = new Set();
      const n = Math.random() < 0.6 ? 1 : Math.random() < 0.8 ? 2 : 3;
      for (let j = 0; j < n; j++) { const p = azar(bolsa); if (usados.has(p.id)) continue; usados.add(p.id); items.push({ p, cant: Math.random() < 0.85 ? 1 : 2 }); }
      const total = items.reduce((s, it) => s + it.p.precio_venta * it.cant, 0);
      const costo = items.reduce((s, it) => s + (it.p.precio_costo || 0) * it.cant, 0);
      const hora = 10 + Math.floor(Math.random() * 10), min = Math.floor(Math.random() * 60);
      const creada = new Date(Date.UTC(dia.getUTCFullYear(), dia.getUTCMonth(), dia.getUTCDate(), hora + 3, min)).toISOString().replace('T', ' ').slice(0, 19);
      if (d === 0 && hora + 3 > new Date().getUTCHours()) continue; // hoy, solo hasta ahora
      const vid = uuidv4();
      db.prepare(`INSERT INTO ventas (id, user_id, tipo, fecha, estado, total, costo_total, medio_pago, monto_pagado, device_id, created_at)
        VALUES (?, ?, 'mostrador', ?, 'cobrada', ?, ?, ?, ?, 'demo', ?)`).run(vid, u.id, fecha, total, costo, azar(MEDIOS), total, creada);
      for (const it of items) {
        db.prepare('INSERT INTO venta_items (id, venta_id, producto_id, nombre, cantidad, precio_unitario, costo_unitario) VALUES (?, ?, ?, ?, ?, ?, ?)')
          .run(uuidv4(), vid, it.p.id, it.p.nombre, it.cant, it.p.precio_venta, it.p.precio_costo || 0);
        vendidos[it.p.id] = (vendidos[it.p.id] || 0) + it.cant;
      }
      nVentas++; totalMes += total;
    }
  }

  // 4) stock: lo que se vendió no deja el stock en negativo; algunos quedan bajos a propósito
  for (const p of prods) {
    const resto = Math.random() < 0.15 ? 1 + Math.floor(Math.random() * 2) : 6 + Math.floor(Math.random() * 20);
    db.prepare('UPDATE productos SET stock = ? WHERE id = ?').run(resto, p.id);
  }
  console.log('\nListo: ' + nVentas + ' ventas en 30 días, total $' + Math.round(totalMes).toLocaleString('es-AR') + '.');
})().catch(e => { console.error('Error:', e.message); process.exit(1); });
