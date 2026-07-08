import { SetMetadata } from '@nestjs/common';

export const REQUIRE_MODULE_KEY = 'requireModule';

// Menandai controller/route dengan modul yang harus diizinkan di
// Role.permissions (matrix per-modul). SUPERADMIN selalu bypass.
export const RequireModule = (moduleKey: string) =>
  SetMetadata(REQUIRE_MODULE_KEY, moduleKey);
