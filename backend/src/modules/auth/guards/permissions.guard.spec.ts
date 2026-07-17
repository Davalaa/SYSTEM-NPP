import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PermissionsGuard } from './permissions.guard';
import { RequireModule } from '../decorators/require-module.decorator';
import type { AuthUser } from '../decorators/current-user.decorator';

// Kelas dummy hanya untuk menempelkan metadata @RequireModule, meniru
// endpoint closeWithAdjustment di invoices.controller.ts (method-level
// @RequireModule('closeWithAdjustment') meng-override class-level
// @RequireModule('invoices')).
class DummyController {
  @RequireModule('closeWithAdjustment')
  closeWithAdjustment() {}
}

function buildContext(user: AuthUser | undefined): ExecutionContext {
  return {
    getHandler: () => DummyController.prototype.closeWithAdjustment,
    getClass: () => DummyController,
    switchToHttp: () => ({
      getRequest: () => ({ user }),
    }),
  } as unknown as ExecutionContext;
}

describe('PermissionsGuard — gate closeWithAdjustment (unit)', () => {
  const guard = new PermissionsGuard(new Reflector());

  it('menolak (ForbiddenException) user yang punya permission invoices tapi TIDAK punya closeWithAdjustment', () => {
    const user: AuthUser = {
      id: 'u1',
      name: 'Staf Sales',
      email: 'sales@npp.co.id',
      role: 'SALES',
      permissions: { invoices: true },
    };

    expect(() => guard.canActivate(buildContext(user))).toThrow(
      ForbiddenException,
    );
  });

  it('meloloskan user yang punya permission closeWithAdjustment secara eksplisit', () => {
    const user: AuthUser = {
      id: 'u2',
      name: 'Finance',
      email: 'finance@npp.co.id',
      role: 'FINANCE',
      permissions: { invoices: true, closeWithAdjustment: true },
    };

    expect(guard.canActivate(buildContext(user))).toBe(true);
  });

  it('SUPERADMIN selalu lolos walau tidak ada key closeWithAdjustment di permissions', () => {
    const user: AuthUser = {
      id: 'u3',
      name: 'Super Admin',
      email: 'superadmin@npp.co.id',
      role: 'SUPERADMIN',
      permissions: {},
    };

    expect(guard.canActivate(buildContext(user))).toBe(true);
  });

  it('menolak request tanpa user (belum login)', () => {
    expect(guard.canActivate(buildContext(undefined))).toBe(false);
  });
});
