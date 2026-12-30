import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

/// Base de datos falsa en memoria: así se prueban login, token y roles
/// sin depender de Supabase.
function prismaFalsa() {
  const usuarios: Array<{
    id: number;
    nombre: string;
    email: string;
    passwordHash: string;
    rol: 'ADMIN' | 'BODEGUERO';
  }> = [];
  return {
    $queryRaw: jest.fn().mockResolvedValue([{ '?column?': 1 }]),
    $transaction: jest.fn(async (ops: Promise<unknown>[]) => Promise.all(ops)),
    usuario: {
      create: jest.fn(async ({ data }) => {
        if (usuarios.some((u) => u.email === data.email)) {
          throw { code: 'P2002' };
        }
        const u = { id: usuarios.length + 1, ...data };
        usuarios.push(u);
        return u;
      }),
      findUnique: jest.fn(async ({ where }) =>
        usuarios.find(
          (u) =>
            (where.email !== undefined && u.email === where.email) ||
            (where.id !== undefined && u.id === where.id),
        ),
      ),
    },
    categoria: {
      create: jest.fn(async ({ data }) => ({ id: 1, ...data })),
      findMany: jest.fn().mockResolvedValue([]),
    },
    producto: {
      findMany: jest.fn().mockResolvedValue([]),
      count: jest.fn().mockResolvedValue(0),
    },
    usuarios,
  };
}

describe('Auth y roles (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: ReturnType<typeof prismaFalsa>;

  beforeEach(async () => {
    prisma = prismaFalsa();
    const moduleFixture = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue(prisma)
      .compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  it('registra como BODEGUERO sin recibir el rol y rechaza duplicados', async () => {
    await request(app.getHttpServer())
      .post('/auth/register')
      .send({
        nombre: 'Ana',
        email: 'ana@x.com',
        password: '12345678',
        rol: 'ADMIN',
      })
      .expect(400);

    await request(app.getHttpServer())
      .post('/auth/register')
      .send({ nombre: 'Ana', email: 'ana@x.com', password: '12345678' })
      .expect(201)
      .expect((res) => {
        expect(res.body.rol).toBe('BODEGUERO');
      });

    await request(app.getHttpServer())
      .post('/auth/register')
      .send({ nombre: 'Ana', email: 'ana@x.com', password: '12345678' })
      .expect(409);
  });

  it('login con clave mala da 401; con la buena devuelve token y /auth/me', async () => {
    await request(app.getHttpServer())
      .post('/auth/register')
      .send({ nombre: 'Ana', email: 'ana@x.com', password: '12345678' })
      .expect(201);

    await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: 'ana@x.com', password: 'mala' })
      .expect(401);

    const login = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: 'ana@x.com', password: '12345678' })
      .expect(201);
    const token = login.body.accessToken as string;
    expect(token).toBeTruthy();

    await request(app.getHttpServer()).get('/auth/me').expect(401);
    await request(app.getHttpServer())
      .get('/auth/me')
      .set('Authorization', `Bearer ${token}`)
      .expect(200)
      .expect((res) => {
        expect(res.body).toEqual({
          sub: 1,
          email: 'ana@x.com',
          rol: 'BODEGUERO',
        });
      });
  });

  it('un BODEGUERO consulta, pero no crea categorías: 403', async () => {
    await request(app.getHttpServer())
      .post('/auth/register')
      .send({ nombre: 'Ana', email: 'ana@x.com', password: '12345678' })
      .expect(201);
    const login = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: 'ana@x.com', password: '12345678' })
      .expect(201);
    const token = login.body.accessToken as string;

    await request(app.getHttpServer())
      .get('/productos')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    await request(app.getHttpServer())
      .post('/categorias')
      .set('Authorization', `Bearer ${token}`)
      .send({ nombre: 'Nueva' })
      .expect(403);
  });

  it('un ADMIN sí puede crear categorías', async () => {
    // Se inserta un ADMIN ya hasheado con la misma función de AuthService.
    const { scryptSync } = await import('node:crypto');
    const sal = 'sal';
    const hash = scryptSync('Admin1234', sal, 64).toString('hex');
    prisma.usuarios.push({
      id: 1,
      nombre: 'Admin',
      email: 'admin@inventarios.com',
      passwordHash: `${sal}:${hash}`,
      rol: 'ADMIN',
    });

    const login = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: 'admin@inventarios.com', password: 'Admin1234' })
      .expect(201);

    await request(app.getHttpServer())
      .post('/categorias')
      .set('Authorization', `Bearer ${login.body.accessToken}`)
      .send({ nombre: 'Nueva' })
      .expect(201);
  });
});
