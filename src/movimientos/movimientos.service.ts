import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, TipoMovimiento } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateMovimientoDto } from './dto/create-movimiento.dto.js';
import { QueryMovimientoDto } from './dto/query-movimiento.dto.js';

const INCLUIR_PRODUCTO = {
  producto: {
    select: { id: true, codigo: true, nombre: true, stock: true },
  },
};

@Injectable()
export class MovimientosService {
  constructor(private readonly prisma: PrismaService) {}

  // Registra el movimiento Y actualiza el stock en una sola transacción.
  // Dentro del callback se usa tx (nunca this.prisma) para que todo vaya junto.
  create(dto: CreateMovimientoDto) {
    return this.prisma.$transaction(async (tx) => {
      if (dto.tipo === TipoMovimiento.ENTRADA) {
        const { count } = await tx.producto.updateMany({
          where: { id: dto.productoId },
          data: { stock: { increment: dto.cantidad } },
        });
        if (count === 0) {
          throw new NotFoundException(
            `El producto ${dto.productoId} no existe`,
          );
        }
      } else {
        // Salida: solo descuenta si hay stock suficiente (evita stock negativo en concurrencia).
        const { count } = await tx.producto.updateMany({
          where: { id: dto.productoId, stock: { gte: dto.cantidad } },
          data: { stock: { decrement: dto.cantidad } },
        });
        if (count === 0) {
          const producto = await tx.producto.findUnique({
            where: { id: dto.productoId },
          });
          if (!producto) {
            throw new NotFoundException(
              `El producto ${dto.productoId} no existe`,
            );
          }
          throw new ConflictException('Stock insuficiente');
        }
      }

      return tx.movimiento.create({
        data: {
          productoId: dto.productoId,
          tipo: dto.tipo,
          cantidad: dto.cantidad,
          motivo: dto.motivo,
        },
        include: INCLUIR_PRODUCTO,
      });
    });
  }

  async findAll(query: QueryMovimientoDto) {
    const { page = 1, limit = 10, productoId, tipo } = query;
    const where: Prisma.MovimientoWhereInput = {
      ...(productoId && { productoId }),
      ...(tipo && { tipo }),
    };

    const [data, total] = await this.prisma.$transaction([
      this.prisma.movimiento.findMany({
        where,
        include: INCLUIR_PRODUCTO,
        orderBy: { id: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.movimiento.count({ where }),
    ]);

    return {
      data,
      meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
    };
  }

  async findOne(id: number) {
    const movimiento = await this.prisma.movimiento.findUnique({
      where: { id },
      include: INCLUIR_PRODUCTO,
    });
    if (!movimiento) {
      throw new NotFoundException(`El movimiento ${id} no existe`);
    }
    return movimiento;
  }
}
