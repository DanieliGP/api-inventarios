import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  createHmac,
  randomBytes,
  scryptSync,
  timingSafeEqual,
} from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service.js';
import { LoginDto } from './dto/login.dto.js';
import { RegisterDto } from './dto/register.dto.js';

export interface Claims {
  sub: number;
  email: string;
  rol: 'ADMIN' | 'BODEGUERO';
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  /// Registra siempre como BODEGUERO. Nunca se recibe el rol del cliente.
  async registrar(dto: RegisterDto) {
    const email = dto.email.trim().toLowerCase();
    try {
      return await this.prisma.usuario.create({
        data: {
          nombre: dto.nombre.trim(),
          email,
          passwordHash: this.hashear(dto.password),
          rol: 'BODEGUERO',
        },
        select: { id: true, nombre: true, email: true, rol: true },
      });
    } catch (e: unknown) {
      if (
        typeof e === 'object' &&
        e !== null &&
        'code' in e &&
        e.code === 'P2002'
      ) {
        throw new ConflictException('Ese correo ya está registrado.');
      }
      throw e;
    }
  }

  async login(dto: LoginDto): Promise<{ accessToken: string }> {
    const email = dto.email.trim().toLowerCase();
    const usuario = await this.prisma.usuario.findUnique({ where: { email } });
    if (!usuario || !this.claveCoincide(dto.password, usuario.passwordHash)) {
      throw new UnauthorizedException('Credenciales inválidas');
    }
    return {
      accessToken: this.firmar({
        sub: usuario.id,
        email: usuario.email,
        rol: usuario.rol,
      }),
    };
  }

  /// `/auth/me`: devuelve los datos que la app necesita del usuario actual.
  async perfil(sub: number) {
    const usuario = await this.prisma.usuario.findUnique({ where: { id: sub } });
    if (!usuario) throw new UnauthorizedException('Token inválido o vencido');
    return { sub: usuario.id, email: usuario.email, rol: usuario.rol };
  }

  /// Verifica la firma y la fecha de vencimiento de un token HS256.
  verificar(token: string): Claims {
    const partes = token.split('.');
    if (partes.length !== 3) {
      throw new UnauthorizedException('Token inválido o vencido');
    }
    const [cabecera, carga, firma] = partes;
    const esperada = this.firmarParte(`${cabecera}.${carga}`);
    const recibida = Buffer.from(firma);
    if (
      recibida.length !== esperada.length ||
      !timingSafeEqual(recibida, Buffer.from(esperada))
    ) {
      throw new UnauthorizedException('Token inválido o vencido');
    }
    try {
      const datos = JSON.parse(
        Buffer.from(carga, 'base64url').toString('utf8'),
      ) as Claims & { exp: number };
      if (
        typeof datos.sub !== 'number' ||
        typeof datos.exp !== 'number' ||
        datos.exp * 1000 <= Date.now()
      ) {
        throw new UnauthorizedException('Token inválido o vencido');
      }
      return { sub: datos.sub, email: datos.email, rol: datos.rol };
    } catch {
      throw new UnauthorizedException('Token inválido o vencido');
    }
  }

  private get secreto(): string {
    return (
      this.config.get<string>('JWT_SECRET') ??
      'dev-secret-cambiar-en-produccion'
    );
  }

  private get duracionSegundos(): number {
    return Number(this.config.get<string>('TOKEN_DURACION_SEGUNDOS') ?? 604800);
  }

  private firmar(claims: Claims): string {
    const ahora = Math.floor(Date.now() / 1000);
    const carga = Buffer.from(
      JSON.stringify({
        ...claims,
        iat: ahora,
        exp: ahora + this.duracionSegundos,
      }),
    ).toString('base64url');
    const cabecera = Buffer.from(
      JSON.stringify({ alg: 'HS256', typ: 'JWT' }),
    ).toString('base64url');
    const cuerpo = `${cabecera}.${carga}`;
    return `${cuerpo}.${this.firmarParte(cuerpo)}`;
  }

  private firmarParte(cuerpo: string): string {
    return createHmac('sha256', this.secreto)
      .update(cuerpo)
      .digest('base64url');
  }

  private hashear(password: string): string {
    const sal = randomBytes(16).toString('hex');
    return `${sal}:${scryptSync(password, sal, 64).toString('hex')}`;
  }

  private claveCoincide(password: string, guardada: string): boolean {
    const [sal, hash] = guardada.split(':');
    if (!sal || !hash) return false;
    const intento = scryptSync(password, sal, 64);
    const esperado = Buffer.from(hash, 'hex');
    return intento.length === esperado.length && timingSafeEqual(intento, esperado);
  }
}
