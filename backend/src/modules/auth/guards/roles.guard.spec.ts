import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { RolesGuard } from './roles.guard';
import { Roles } from '../decorators/roles.decorator';
import type { AuthUser } from '../decorators/current-user.decorator';

// Kelas dummy hanya untuk menempelkan metadata @Roles, meniru
// UsersController {/users} yang di-decorate @Roles('SUPERADMIN', 'ADMIN').
class DummyController {
  @Roles('SUPERADMIN', 'ADMIN')
  restrictedAction() {}

  unrestrictedAction() {}
}

function buildContext(
  user: AuthUser | undefined,
  handler: 'restrictedAction' | 'unrestrictedAction',
): ExecutionContext {
  return {
    getHandler: () => DummyController.prototype[handler],
    getClass: () => DummyController,
    switchToHttp: () => ({
      getRequest: () => ({ user }),
    }),
  } as unknown as ExecutionContext;
}

describe('RolesGuard (unit)', () => {
  const guard = new RolesGuard(new Reflector());

  it('meloloskan user dengan role yang ada di daftar @Roles', () => {
    const user: AuthUser = {
      id: 'u1',
      name: 'Super Admin',
      email: 'superadmin@npp.co.id',
      role: 'SUPERADMIN',
      permissions: {},
    };
    expect(guard.canActivate(buildContext(user, 'restrictedAction'))).toBe(true);
  });

  it('menolak (ForbiddenException) user dengan role di luar daftar @Roles', () => {
    const user: AuthUser = {
      id: 'u2',
      name: 'Staf Sales',
      email: 'sales@npp.co.id',
      role: 'SALES',
      permissions: {},
    };
    expect(() => guard.canActivate(buildContext(user, 'restrictedAction'))).toThrow(
      'Role SALES tidak diizinkan mengakses resource ini',
    );
  });

  it('menolak request tanpa user (belum login)', () => {
    expect(guard.canActivate(buildContext(undefined, 'restrictedAction'))).toBe(false);
  });

  it('meloloskan siapa pun di route tanpa @Roles', () => {
    const user: AuthUser = {
      id: 'u3',
      name: 'Staf Gudang',
      email: 'gudang@npp.co.id',
      role: 'WAREHOUSE',
      permissions: {},
    };
    expect(guard.canActivate(buildContext(user, 'unrestrictedAction'))).toBe(true);
  });
});
