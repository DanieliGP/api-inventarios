import { Body, Controller, Get, Post, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthService } from './auth.service.js';
import type { RequestConUsuario } from './auth.guard.js';
import { Public } from './decorators.js';
import { LoginDto } from './dto/login.dto.js';
import { RegisterDto } from './dto/register.dto.js';

@ApiTags('Autenticación')
@ApiBearerAuth()
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Public()
  @Post('login')
  login(@Body() dto: LoginDto) {
    return this.auth.login(dto);
  }

  @Public()
  @Post('register')
  registrar(@Body() dto: RegisterDto) {
    return this.auth.registrar(dto);
  }

  @Get('me')
  perfil(@Req() req: RequestConUsuario) {
    return this.auth.perfil(req.user!.sub);
  }
}
