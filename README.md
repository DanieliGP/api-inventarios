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

3. Aplica la migración y genera el cliente:

```bash
npx prisma migrate dev --name init
npx prisma generate
```

## Endpoints

| Método | Ruta | Descripción |
|---|---|---|
| GET | /health | Estado de la API y la base de datos |
| GET | /categorias | Listar categorías |
| GET | /categorias/:id | Obtener una categoría |
| POST | /categorias | Crear categoría |
| PATCH | /categorias/:id | Actualizar categoría |
| DELETE | /categorias/:id | Eliminar categoría |

## Nombres duplicados en categorías

`nombre` es único en la base. Si se crea dos veces la misma categoría, la segunda operación falla: en esta versión responde `500`, pero lo correcto es `409 Conflict`. Un `500` significa que el servidor tuvo un fallo inesperado, mientras que aquí el problema es previsible y viene de los datos del cliente (un nombre repetido); el código `409` comunica ese conflicto sin culpar al servidor.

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

## Notas
- `.env` contiene secretos y **no** se sube a GitHub (usa `.env.example`).
