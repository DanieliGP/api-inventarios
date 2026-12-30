// Reúne configuración, persistencia y recursos de la API.
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AuthModule } from './auth/auth.module.js';
import { CategoriasModule } from './categorias/categorias.module.js';
import { HealthController } from './health/health.controller.js';
import { MovimientosModule } from './movimientos/movimientos.module.js';
import { ProductosModule } from './productos/productos.module.js';
import { PrismaModule } from './prisma/prisma.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    PrismaModule,
    AuthModule,
    CategoriasModule,
    ProductosModule,
    MovimientosModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
