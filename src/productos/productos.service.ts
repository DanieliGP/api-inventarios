import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateProductoDto } from './dto/create-producto.dto.js';
import { QueryProductoDto } from './dto/query-producto.dto.js';
import { UpdateProductoDto } from './dto/update-producto.dto.js';

const INCLUIR_CATEGORIA = {
  categoria: { select: { id: true, nombre: true } },
};

@Injectable()
export class ProductosService {
  constructor(private readonly prisma: PrismaService) {}

  create(dto: CreateProductoDto) {
    return this.prisma.producto.create({
      data: dto,
      include: INCLUIR_CATEGORIA,
    });
  }

  async findAll(query: QueryProductoDto) {
    const { page = 1, limit = 10, search, categoriaId } = query;

    const where: Prisma.ProductoWhereInput = {
      ...(categoriaId && { categoriaId }),
      ...(search && {
        OR: [
          { nombre: { contains: search, mode: 'insensitive' } },
          { codigo: { contains: search, mode: 'insensitive' } },
        ],
      }),
    };

    const [data, total] = await this.prisma.$transaction([
      this.prisma.producto.findMany({
        where,
        include: INCLUIR_CATEGORIA,
        orderBy: { id: 'asc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.producto.count({ where }),
    ]);

    return {
      data,
      meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
    };
  }

  async findOne(id: number) {
    const producto = await this.prisma.producto.findUnique({
      where: { id },
      include: INCLUIR_CATEGORIA,
    });
    if (!producto) {
      throw new NotFoundException(`El producto ${id} no existe`);
    }
    return producto;
  }

  async update(id: number, dto: UpdateProductoDto) {
    await this.findOne(id);
    return this.prisma.producto.update({
      where: { id },
      data: dto,
      include: INCLUIR_CATEGORIA,
    });
  }

  async remove(id: number) {
    await this.findOne(id);
    return this.prisma.producto.delete({ where: { id } });
  }
}
