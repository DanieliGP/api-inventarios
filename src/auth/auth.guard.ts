import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { Rol } from '../generated/prisma/enums.js';
import { AuthService, Claims } from './auth.service.js';
import { ES_PUBLICO_KEY, ROLES_KEY } from './decorators.js';

export type RequestConUsuario = Request & { user?: Claims };

/// Todas las rutas piden token salvo las marcadas con @Public().
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly auth: AuthService,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const esPublico = this.reflector.getAllAndOverride<boolean>(ES_PUBLICO_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (esPublico) return true;

    const req = context.switchToHttp().getRequest<RequestConUsuario>();
    const cabecera = req.headers['authorization'];
    if (!cabecera?.startsWith('Bearer ')) {
      throw new UnauthorizedException('Falta el token de acceso');
    }
    (req as RequestConUsuario & { user: Claims }).user = this.auth.verificar(
      cabecera.slice(7),
    );
    return true;
  }
}

/// Ocultar un botón no protege la API: este guard responde 403 a un
/// BODEGUERO que intente crear, editar o eliminar con Postman o curl.
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const roles = this.reflector.getAllAndOverride<Rol[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!roles?.length) return true;

    const req = context.switchToHttp().getRequest<RequestConUsuario>();
    if (!req.user || !roles.includes(req.user.rol as Rol)) {
      throw new ForbiddenException('No tienes permiso para hacer esto.');
    }
    return true;
  }
}
