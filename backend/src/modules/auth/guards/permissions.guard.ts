import {
  ExecutionContext,
  Injectable,
  ForbiddenException,
} from '@nestjs/common';
import { CanActivate } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { REQUIRE_MODULE_KEY } from '../decorators/require-module.decorator';
import type { AuthUser } from '../decorators/current-user.decorator';

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const moduleKey = this.reflector.getAllAndOverride<string | undefined>(
      REQUIRE_MODULE_KEY,
      [context.getHandler(), context.getClass()],
    );

    // Route tanpa @RequireModule tidak dibatasi permission modul.
    if (!moduleKey) return true;

    const request = context.switchToHttp().getRequest();
    const user = request.user as AuthUser | undefined;

    if (!user) return false;
    if (user.role === 'SUPERADMIN') return true;

    const allowed = user.permissions?.[moduleKey] === true;
    if (!allowed) {
      throw new ForbiddenException(
        `Role ${user.role} tidak memiliki akses ke modul ini`,
      );
    }

    return true;
  }
}
