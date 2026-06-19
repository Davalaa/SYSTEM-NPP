import { Module } from '@nestjs/common';
import { PrismaModule } from './prisma/prisma.module';
import { CustomersModule } from './modules/customers/customers.module';
import { VendorsModule } from './modules/vendors/vendors.module';
import { ProductCategoriesModule } from './modules/product-categories/product-categories.module';
import { ProductsModule } from './modules/products/products.module';
import { WarehousesModule } from './modules/warehouses/warehouses.module';
import { InventoryModule } from './modules/inventory/inventory.module';
import { ConfigModule } from '@nestjs/config';
import { AuthModule } from './modules/auth/auth.module';
import { APP_GUARD } from '@nestjs/core';
import { JwtAuthGuard } from './modules/auth/guards/jwt-auth.guard';
import { ApprovalsModule } from './modules/approvals/approvals.module';
<<<<<<< HEAD
import { QuotationsModule } from './modules/quotations/quotations.module';
import { SalesOrdersModule } from './modules/sales-orders/sales-orders.module';
import { PurchaseRequestsModule } from './modules/purchase-requests/purchase-requests.module';
import { PurchaseOrdersModule } from './modules/purchase-orders/purchase-orders.module';
import { DashboardModule } from './modules/dashboard/dashboard.module';
import { InvoicesModule } from './modules/invoices/invoices.module';
import { PaymentsModule } from './modules/payments/payments.module';
import { VendorBillsModule } from './modules/vendor-bills/vendor-bills.module';
import { VendorPaymentsModule } from './modules/vendor-payments/vendor-payments.module';

=======
import { UsersModule } from './modules/users/users.module';
import { QuotationsModule } from './modules/quotations/quotations.module';
import { SalesOrdersModule } from './modules/sales-orders/sales-orders.module';
import { InvoicesModule } from './modules/invoices/invoices.module';
import { DashboardModule } from './modules/dashboard/dashboard.module';
import { PurchaseOrdersModule } from './modules/purchase-orders/purchase-orders.module';
import { PurchaseRequestsModule } from './modules/purchase-requests/purchase-requests.module';
import { VendorBillsModule } from './modules/vendor-bills/vendor-bills.module';
import { VendorPaymentsModule } from './modules/vendor-payments/vendor-payments.module';
import { PaymentsModule } from './modules/payments/payments.module';
>>>>>>> e6d33d8 (add new files and folders)

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    PrismaModule,
    AuthModule,
    CustomersModule,
    VendorsModule,
    ProductCategoriesModule,
    ProductsModule,
    WarehousesModule,
    InventoryModule,
    AuthModule,
<<<<<<< HEAD
    ApprovalsModule,
    QuotationsModule,
    SalesOrdersModule,
    PurchaseRequestsModule,
    PurchaseOrdersModule,
    DashboardModule,
    InvoicesModule,
    PaymentsModule,
    VendorBillsModule,
    VendorPaymentsModule
=======
    UsersModule,
    SalesOrdersModule,
    QuotationsModule,
    ApprovalsModule,
    InvoicesModule,
    DashboardModule,
    PurchaseOrdersModule,
    PurchaseRequestsModule,
    VendorBillsModule,
    VendorPaymentsModule,
    PaymentsModule,
>>>>>>> e6d33d8 (add new files and folders)
  ],
  controllers: [],
  providers: [
  {
    provide: APP_GUARD,
    useClass: JwtAuthGuard,
  },
],
})
export class AppModule {}