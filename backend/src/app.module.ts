import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';

import { PrismaModule } from './prisma/prisma.module';
import { JwtAuthGuard } from './modules/auth/guards/jwt-auth.guard';
import { PermissionsGuard } from './modules/auth/guards/permissions.guard';
import { RolesGuard } from './modules/auth/guards/roles.guard';

import { AuthModule } from './modules/auth/auth.module';
import { CustomersModule } from './modules/customers/customers.module';
import { VendorsModule } from './modules/vendors/vendors.module';
import { ProductCategoriesModule } from './modules/product-categories/product-categories.module';
import { ProductsModule } from './modules/products/products.module';
import { WarehousesModule } from './modules/warehouses/warehouses.module';
import { InventoryModule } from './modules/inventory/inventory.module';
import { ApprovalsModule } from './modules/approvals/approvals.module';
import { QuotationsModule } from './modules/quotations/quotations.module';
import { SalesOrdersModule } from './modules/sales-orders/sales-orders.module';
import { PurchaseOrdersModule } from './modules/purchase-orders/purchase-orders.module';
import { DashboardModule } from './modules/dashboard/dashboard.module';
import { InvoicesModule } from './modules/invoices/invoices.module';
import { PaymentsModule } from './modules/payments/payments.module';
import { VendorBillsModule } from './modules/vendor-bills/vendor-bills.module';
import { VendorPaymentsModule } from './modules/vendor-payments/vendor-payments.module';
import { UsersModule } from './modules/users/users.module';
import { ReportsModule } from './modules/reports/reports.module';
import { VendorPricelistsModule } from './modules/vendor-pricelists/vendor-pricelists.module';
import { AccountingModule } from './modules/accounting/accounting.module';
import { PayrollModule } from './modules/payroll/payroll.module';
import { ManualExpensesModule } from './modules/manual-expenses/manual-expenses.module';
import { ManualIncomeModule } from './modules/manual-income/manual-income.module';
import { FixedAssetsModule } from './modules/fixed-assets/fixed-assets.module';
import { CompanySettingsModule } from './modules/company-settings/company-settings.module';
import { OotOrdersModule } from './modules/oot-orders/oot-orders.module';
import { IncomingOotLettersModule } from './modules/incoming-oot-letters/incoming-oot-letters.module';
import { OpeningBalanceModule } from './modules/opening-balance/opening-balance.module';
import { OpeningBalanceItemsModule } from './modules/opening-balance-items/opening-balance-items.module';
import { AuditLogModule } from './modules/audit-log/audit-log.module';
import { ProspectCustomersModule } from './modules/prospect-customers/prospect-customers.module';

@Module({
  imports: [
    ThrottlerModule.forRoot([
      {
        name: 'short',
        ttl: 60000, // 1 menit
        limit: 100, // 100 request per menit
      },
    ]),

    ConfigModule.forRoot({ isGlobal: true }),

    PrismaModule,
    AuthModule,
    CustomersModule,
    VendorsModule,
    ProductCategoriesModule,
    ProductsModule,
    WarehousesModule,
    InventoryModule,
    ApprovalsModule,
    QuotationsModule,
    SalesOrdersModule,
    PurchaseOrdersModule,
    DashboardModule,
    InvoicesModule,
    PaymentsModule,
    VendorBillsModule,
    VendorPaymentsModule,
    UsersModule,
    ReportsModule,
    VendorPricelistsModule,
    AccountingModule,
    PayrollModule,
    ManualExpensesModule,
    ManualIncomeModule,
    FixedAssetsModule,
    CompanySettingsModule,
    OotOrdersModule,
    IncomingOotLettersModule,
    OpeningBalanceModule,
    OpeningBalanceItemsModule,
    AuditLogModule,
    ProspectCustomersModule,
  ],
  controllers: [],
  providers: [
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
    {
      provide: APP_GUARD,
      useClass: JwtAuthGuard,
    },
    {
      provide: APP_GUARD,
      useClass: PermissionsGuard,
    },
    {
      provide: APP_GUARD,
      useClass: RolesGuard,
    },
  ],
})
export class AppModule {}
