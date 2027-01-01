// Datos iniciales idempotentes: un ADMIN y suficientes productos para ver la página 2.
// Ejecutar tras la migración: npm run seed
import 'dotenv/config';
import { randomBytes, scryptSync } from 'node:crypto';
import pg from 'pg';

const { Pool } = pg;

const hash = (password) => {
  const sal = randomBytes(16).toString('hex');
  return `${sal}:${scryptSync(password, sal, 64).toString('hex')}`;
};

const categorias = [
  ['Herramientas', 'Taladros, llaves y equipo manual'],
  ['Eléctricos', 'Cables, interruptores y luminarias'],
  ['Seguridad', 'Guantes, cascos y gafas'],
  ['Plomería', 'Tuberías, válvulas y conexiones'],
];

const productos = [
  ['HER-001', 'Taladro percutor 650W', 'Taladro con percusión y maletín', 89.9, 18, 5, 'Herramientas'],
  ['HER-002', 'Juego de llaves combinadas', 'Juego de 12 llaves de acero', 32.5, 24, 6, 'Herramientas'],
  ['HER-003', 'Destornillador eléctrico', 'Destornillador recargable USB', 27.0, 30, 8, 'Herramientas'],
  ['HER-004', 'Sierra circular 7 pulgadas', 'Sierra con disco incluido', 119.0, 9, 3, 'Herramientas'],
  ['ELE-001', 'Cable UTP Cat6 caja 305m', 'Cable de red trenzado', 74.9, 12, 4, 'Eléctricos'],
  ['ELE-002', 'Interruptor doble 10A', 'Interruptor de pared', 4.2, 80, 20, 'Eléctricos'],
  ['ELE-003', 'Luminaria LED 18W', 'Panel LED de techo', 15.8, 40, 10, 'Eléctricos'],
  ['SEG-001', 'Guantes de seguridad', 'Guantes anticorte talla L', 9.5, 50, 15, 'Seguridad'],
  ['SEG-002', 'Casco de seguridad', 'Casco con visera', 18.0, 25, 8, 'Seguridad'],
  ['SEG-003', 'Gafas protectoras', 'Gafas transparentes antiimpacto', 7.3, 45, 12, 'Seguridad'],
  ['PLO-001', 'Tubería PVC 1/2 pulgada', 'Tubería rígida de 3 metros', 6.8, 60, 15, 'Plomería'],
  ['PLO-002', 'Válvula de bola 1/2', 'Válvula de latón', 12.4, 22, 6, 'Plomería'],
];

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

try {
  const email = (process.env.ADMIN_EMAIL ?? 'admin@inventarios.com').trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD ?? 'Admin1234';

  await pool.query(
    `INSERT INTO "Usuario" (nombre, email, "passwordHash", rol, "updatedAt")
     VALUES ('Administrador', $1, $2, 'ADMIN', NOW())
     ON CONFLICT (email) DO NOTHING`,
    [email, hash(password)],
  );

  for (const [nombre, descripcion] of categorias) {
    await pool.query(
      `INSERT INTO "Categoria" (nombre, descripcion, "updatedAt")
       VALUES ($1, $2, NOW())
       ON CONFLICT (nombre) DO NOTHING`,
      [nombre, descripcion],
    );
  }

  const { rows: cats } = await pool.query('SELECT id, nombre FROM "Categoria"');
  const idPorNombre = new Map(cats.map((c) => [c.nombre, c.id]));

  for (const [codigo, nombre, descripcion, precio, stock, stockMinimo, categoria] of productos) {
    await pool.query(
      `INSERT INTO "Producto" (codigo, nombre, descripcion, precio, stock, "stockMinimo", "categoriaId", "updatedAt")
       VALUES ($1, $2, $3, $4, $5, $6, $7, NOW())
       ON CONFLICT (codigo) DO NOTHING`,
      [codigo, nombre, descripcion, precio, stock, stockMinimo, idPorNombre.get(categoria)],
    );
  }

  console.log(`Listo: ADMIN ${email}, ${cats.length} categorías y ${productos.length} productos.`);
} finally {
  await pool.end();
}
