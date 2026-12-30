import { SetMetadata } from '@nestjs/common';
import { Rol } from '../generated/prisma/enums.js';

export const ES_PUBLICO_KEY = 'esPublico';
export const ROLES_KEY = 'roles';

/// Marca una ruta a la que se entra sin token.
export const Public = () => SetMetadata(ES_PUBLICO_KEY, true);

/// Limita una ruta a los roles indicados; el guard responde 403 si no coincide.
export const Roles = (...roles: Rol[]) => SetMetadata(ROLES_KEY, roles);
