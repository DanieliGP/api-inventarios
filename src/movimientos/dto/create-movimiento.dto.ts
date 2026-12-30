import {
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';
import { TipoMovimiento } from '../../generated/prisma/client.js';

export class CreateMovimientoDto {
  @IsInt()
  @Min(1)
  productoId: number;

  @IsEnum(TipoMovimiento)
  tipo: TipoMovimiento;

  @IsInt()
  @Min(1)
  cantidad: number;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  motivo?: string;
}
