// Prepara validación, documentación y arranque de la API.
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module.js';
import { PrismaExceptionFilter } from './prisma-exception/prisma-exception.filter.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  // Permite que Prisma cierre la conexión al apagar el proceso.
  app.enableShutdownHooks();

  // Valida todos los DTO: descarta campos desconocidos y rechaza los que sobran.
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      // Habilita las transformaciones declaradas en los DTO.
      transform: true,
    }),
  );

  // Convierte errores de Prisma (duplicados, relaciones) en respuestas HTTP.
  app.useGlobalFilters(new PrismaExceptionFilter());

  // Documentación interactiva en /docs
  const config = new DocumentBuilder()
    .setTitle('API de Inventarios')
    .setDescription('API del curso de Frameworks')
    .setVersion('1.0')
    .build();
  SwaggerModule.setup('docs', app, () =>
    SwaggerModule.createDocument(app, config),
  );

  await app.listen(process.env.PORT ?? 3000);
}
void bootstrap();
