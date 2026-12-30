# API de Inventarios

API REST para la gestión de inventarios (curso de Frameworks, NestJS + Supabase + Prisma).

## Ejecutar

```bash
npm install
npm run start:dev
```

- API: http://localhost:3000
- Swagger: http://localhost:3000/docs

## Configuración

1. Crea un proyecto en Supabase y copia la cadena **Session pooler** (puerto 5432).
2. Crea tu `.env` a partir de la plantilla y pega la cadena:

```bash
copy .env.example .env
```

3. Aplica las migraciones, genera el cliente y siembra los datos iniciales:

```bash
npx prisma migrate deploy
npx prisma generate
npm run seed
```

`npm run seed` es idempotente: crea la cuenta `ADMIN` (`admin@inventarios.com` /
`Admin1234` por defecto, configurable con `ADMIN_EMAIL` y `ADMIN_PASSWORD`),
4 categorías y 12 productos (para probar la página 2).

> La migración `20261106200418_init` solo creaba `Categoria`; la migración
> `20261230_auth_y_esquema_completo` crea `Producto`, `Movimiento`, `Usuario` y
> los enums, y se puede aplicar aunque la primera ya se haya ejecutado.

## Endpoints

| Método | Ruta | Descripción |
|---|---|---|
| GET | /health | Estado de la API y la base de datos |
| GET | /categorias | Listar categorías |
| GET | /categorias/:id | Obtener una categoría |
| POST | /categorias | Crear categoría |
| PATCH | /categorias/:id | Actualizar categoría |
| DELETE | /categorias/:id | Eliminar categoría |
| GET | /productos | Listar productos (paginado y con filtros) |
| GET | /productos/:id | Obtener un producto |
| POST | /productos | Crear producto |
| PATCH | /productos/:id | Actualizar producto |
| DELETE | /productos/:id | Eliminar producto |
| POST | /movimientos | Registrar una entrada o salida de stock |
| GET | /movimientos | Listar movimientos (paginado y con filtros) |
| GET | /movimientos/:id | Obtener un movimiento |

### Parámetros de consulta de `GET /productos`

| Parámetro | Tipo | Por defecto | Descripción |
|---|---|---|---|
| `page` | entero ≥ 1 | `1` | Número de página |
| `limit` | entero entre 1 y 100 | `10` | Cantidad de productos por página |
| `search` | texto | — | Busca en `nombre` o `codigo` sin distinguir mayúsculas |
| `categoriaId` | entero | — | Filtra los productos de una categoría |

La respuesta trae `{ data, meta }`, donde `meta` incluye `total`, `page`, `limit` y `totalPages`. Cada producto incluye `categoria: { id, nombre }`. El campo `stock` no se acepta al crear ni actualizar desde el cliente: solo lo modifican los movimientos de inventario.

### Parámetros de consulta de `GET /movimientos`

| Parámetro | Tipo | Por defecto | Descripción |
|---|---|---|---|
| `page` | entero ≥ 1 | `1` | Número de página |
| `limit` | entero entre 1 y 100 | `10` | Cantidad de movimientos por página |
| `productoId` | entero | — | Filtra los movimientos de un producto |
| `tipo` | `ENTRADA` o `SALIDA` | — | Filtra por tipo de movimiento |

Los movimientos son una tabla transaccional: se crean y **no se editan ni se borran** (no hay `PATCH` ni `DELETE`). Una `ENTRADA` suma la cantidad al stock y una `SALIDA` la resta, todo dentro de una transacción. Una salida mayor al stock disponible responde `409 Stock insuficiente` y no cambia nada.

## Experimento de rollback

Se lanzó un error intencional (`throw new Error('boom')`) dentro de `$transaction`, después de actualizar el stock y crear el movimiento. Al enviar una `ENTRADA` de 20 unidades al producto `3` (con `stock: 70`), la API respondió `500 Internal Server Error`, pero el stock permaneció en `70` y no se guardó el movimiento. Esto demuestra que una transacción es atómica ("todo o nada"): si algo falla a la mitad, PostgreSQL deshace todos los cambios (*rollback*) para evitar datos inconsistentes.

## Prueba de concurrencia

Con el producto `3` en `stock: 10`, se enviaron 6 peticiones simultáneas `POST /movimientos` de tipo `SALIDA` por `5` unidades cada una.

Resultado obtenido: `201, 201, 409, 409, 409, 409`

Solo 2 peticiones fueron aceptadas (descontando 10 unidades en total) y las otras 4 fueron rechazadas con `409 Conflict` ("Stock insuficiente"), evitando que el stock quedara negativo gracias al `updateMany` condicional con `gte` dentro de `$transaction`.

## Nombres duplicados y errores de Prisma

Un nombre de categoría o un código de producto repetido responde `409 Conflict`, y una categoría inexistente o con productos asociados responde `409`; un registro que no existe responde `404`. Todo esto lo resuelve un filtro global de excepciones de Prisma (`P2002` y `P2003` → `409`, `P2025` → `404`), no el servidor con un `500`.

## ¿Por qué no hay `try/catch` en los services?

En NestJS los services solo **lanzan** errores (`throw new NotFoundException(...)` o el propio error de Prisma); un filtro de excepciones global los atrapa una sola vez y decide el código HTTP. Así evitamos repetir un `try/catch` en cada método y no mezclamos la lógica de negocio con las respuestas HTTP. Solo usaría `try/catch` cuando necesite hacer algo que Nest no hace: recuperarme y responder otra cosa (como `/health`, que devuelve `503` si falla la base), traducir un error de una librería o cerrar recursos en `finally`.

## Mi API de Inventarios

La API tendrá 3 recursos (en plural):

- `categorias`: tabla maestra para clasificar los productos.
- `productos`: catálogo de productos, cada uno con su categoría y stock.
- `movimientos`: entradas y salidas que actualizan el stock de un producto.

Ejemplos de URLs REST:

- `GET /productos` → listar productos.
- `POST /productos` → crear un producto.
- `GET /categorias` → listar categorías.
- `POST /movimientos` → registrar una entrada o salida de stock.
- `PATCH /productos/:id` → actualizar un producto.

## Preguntas de la clase 1

1. **¿Qué es un framework y en qué se diferencia de una librería?**
   Un framework define la estructura y el flujo de la aplicación, y llama a tu código. Una librería es una herramienta que tú llamas cuando la necesitas. NestJS es el framework; una dependencia como `bcryptjs` sería una librería.

2. **Menciona 2 criterios para elegir un framework.**
   El tipo de proyecto y el lenguaje que maneja el equipo; también pesan la comunidad, el soporte LTS y el rendimiento. En este curso elegimos NestJS por TypeScript, su CLI y su ecosistema.

3. **¿Qué verbo HTTP usarías para crear, leer, actualizar y eliminar?**
   `POST` para crear, `GET` para leer, `PATCH` (o `PUT`) para actualizar y `DELETE` para eliminar.

4. **¿Qué significan los códigos 201, 404 y 400?**
   `201`: recurso creado. `404`: recurso no encontrado. `400`: la petición del cliente es inválida (datos mal formados o que no validan).

5. **¿Qué hace cada una de estas piezas de NestJS: module, controller y service?**
   El `module` agrupa y conecta las piezas de un recurso; el `controller` atiende las rutas HTTP; el `service` contiene la lógica de negocio y el acceso a datos.

## Autenticación y roles (Tarea 6)

Todas las rutas piden `Authorization: Bearer <accessToken>`, salvo `/health`,
`POST /auth/login` y `POST /auth/register`.

| Método | Ruta | Descripción |
|---|---|---|
| POST | /auth/login | Devuelve `{ accessToken }` (HS256 con `sub`, `email`, `rol`) |
| POST | /auth/register | Crea siempre `BODEGUERO` (el rol enviado por el cliente se ignora) |
| GET | /auth/me | Devuelve `{ sub, email, rol }` del usuario actual |

- **ADMIN**: crear, editar y eliminar categorías y productos.
- **BODEGUERO**: solo consultar y registrar movimientos; las escrituras responden `403`.
- La clave se guarda hasheada con `scrypt` y sal aleatoria (`Usuario.passwordHash`).

## Notas
- `.env` contiene secretos y **no** se sube a GitHub (usa `.env.example`).
- En Render define `DATABASE_URL` y `JWT_SECRET`; build:
  `npm install && npx prisma generate && npx prisma migrate deploy && npm run build`;
  start: `npm run start:prod`.
