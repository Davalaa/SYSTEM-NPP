import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { UserStatus } from '@prisma/client';
import { PrismaService } from '../../../prisma/prisma.service';

export interface JwtPayload {
  sub: string;
  email: string;
  role: string;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    private readonly prisma: PrismaService,
    configService: ConfigService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: configService.get<string>('JWT_SECRET') as string,
    });
  }

  async validate(payload: JwtPayload) {
    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      include: { role: true },
    });

    if (!user || user.status !== UserStatus.ACTIVE) {
      throw new UnauthorizedException('User tidak ditemukan atau tidak aktif');
    }

    // Tandai user sedang aktif, di-throttle 60 detik supaya tidak menulis
    // ke DB di setiap request. Dipakai untuk fitur "siapa sedang online".
    const now = new Date();
    if (
      !user.lastActiveAt ||
      now.getTime() - user.lastActiveAt.getTime() > 60_000
    ) {
      this.prisma.user
        .update({ where: { id: user.id }, data: { lastActiveAt: now } })
        .catch(() => undefined);
    }

    // Object ini yang jadi request.user
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role.name,
      permissions: (user.role.permissions as Record<string, boolean>) ?? null,
    };
  }
}
