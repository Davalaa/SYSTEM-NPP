export interface Customer {
  id: string;
  code: string;
  name: string;
  email: string | null;
  phone: string | null;
  address: string | null;
  city: string | null;
  province: string | null;
  createdAt: string;
}

export interface Vendor {
  id: string;
  code: string;
  name: string;
  email: string | null;
  phone: string | null;
  address: string | null;
  city: string | null;
  province: string | null;
  createdAt: string;
}

export type ProductCategoryType = 'STANDARD' | 'LINEN';

export interface ProductCategory {
  id: string;
  code: string;
  name: string;
  description: string | null;
  isActive: boolean;
  type: ProductCategoryType;
  createdAt: string;
}

export interface ProductUnitConversion {
  id: string;
  productId: string;
  unitName: string;
  conversionFactor: number;
  isBase: boolean;
}

export type ProductRegulatoryClass = 'REGULAR' | 'OOT' | 'PREKURSOR';

export interface Product {
  id: string;
  code: string;
  name: string;
  description: string | null;
  categoryId: string;
  category: ProductCategory;
  unit: string;
  purchasePrice: number;
  sellingPrice: number;
  minimumStock: number;
  isActive: boolean;
  regulatoryClass: ProductRegulatoryClass;
  activeSubstance: string | null;
  dosageForm: string | null;
  strength: string | null;
  productType: string | null;
  material: string | null;
  size: string | null;
  color: string | null;
  tkdnPercent: number | null;
  usageNote: string | null;
  taxable: boolean;
  defaultTaxRate: number;
  createdAt: string;
  unitConversions?: ProductUnitConversion[];
}

export interface Warehouse {
  id: string;
  code: string;
  name: string;
  address: string | null;
  createdAt: string;
}

export interface StockBalance {
  id: string;
  product: Product;
  warehouse: Warehouse;
  quantity: number;
  updatedAt: string;
}

export interface StockMovement {
  id: string;
  product: Product;
  warehouse: Warehouse;
  type: 'IN' | 'OUT' | 'ADJUSTMENT';
  quantity: number;
  unit?: string | null;
  price?: number | null;
  batchNumber?: string | null;
  expiryDate?: string | null;
  referenceNo?: string | null;
  note?: string | null;
  createdAt: string;
}

// Stok per batch: NO, KD ITEM, NAMA ITEM, JUMLAH, SATUAN, HARGA, ED & BATCH
export interface StockBatchRow {
  no: number;
  id: string;
  productId: string;
  kdItem: string;
  namaItem: string;
  category: string | null;
  jumlah: number;
  satuan: string;
  harga: number;
  expiryDate: string | null;
  batchNumber: string;
  warehouseId: string;
  warehouseName: string;
  updatedAt: string;
}

export interface CompanySetting {
  id: string;
  companyName: string;
  address: string | null;
  phone: string | null;
  email: string | null;
  npwp: string | null;
  licenseNumbers: string | null;
  idak: string | null;
  cdob: string | null;
  bankName: string | null;
  bankAccountName: string | null;
  bankAccountNo: string | null;
  logoBase64: string | null;
  city: string | null;
  signatoryName: string | null;
  signatoryTitle: string | null;
  sphSignatoryName: string | null;
  sphSignatoryTitle: string | null;
  stampBase64: string | null;
  signatureSphBase64: string | null;
  signatureInvoiceBase64: string | null;
  // Tarif PPN default untuk produk baru
  defaultVatRate: number;
  vatEffectiveDate: string | null;
}

export interface OpeningBalance {
  id: string;
  asOfDate: string;
  cashAndBank: number;
  receivables: number;
  payables: number;
  note: string | null;
}

export type OpeningBalanceItemType = 'RECEIVABLE' | 'PAYABLE';

export interface OpeningBalanceSettlement {
  id: string;
  amount: number;
  settlementDate: string;
  note: string | null;
  createdBy?: Pick<User, 'id' | 'name'> | null;
}

export interface OpeningBalanceItem {
  id: string;
  type: OpeningBalanceItemType;
  customerId: string | null;
  vendorId: string | null;
  customer: Pick<Customer, 'id' | 'name' | 'code'> | null;
  vendor: Pick<Vendor, 'id' | 'name' | 'code'> | null;
  description: string;
  originalDate: string;
  amount: number;
  note: string | null;
  settledAmount: number;
  remaining: number;
  settlements: OpeningBalanceSettlement[];
}

export interface Role {
  id: string;
  name: string;
  description: string | null;
  permissions?: Record<string, boolean> | null;
}

export interface User {
  id: string;
  name: string;
  email: string;
  status: 'ACTIVE' | 'INACTIVE';
  roleId: string;
  role: Role;
  lastLoginAt?: string | null;
  lastActiveAt?: string | null;
  createdAt: string;
}

export type QuotationStatus =
  | 'DRAFT'
  | 'WAITING_APPROVAL'
  | 'APPROVED'
  | 'REJECTED'
  | 'CONVERTED';

export interface QuotationItem {
  id: string;
  productId: string;
  product: Pick<Product, 'id' | 'name' | 'code' | 'unit' | 'category'>;
  unit: string;
  quantity: number;
  price: number;
  discount: number;
  taxRate: number;
  taxAmount: number;
  total: number;
}

export interface Quotation {
  id: string;
  quotationNo: string;
  customerId: string;
  customer: Pick<Customer, 'id' | 'name' | 'code'>;
  recipientName: string | null;
  subject: string | null;
  quotationDate: string;
  validUntil: string | null;
  status: QuotationStatus;
  note: string | null;
  subtotal: number;
  discount: number;
  tax: number;
  grandTotal: number;
  introText?: string | null;
  offerConditions?: string | null;
  items: QuotationItem[];
  createdAt: string;
  createdBy: Pick<User, 'id' | 'name'> | null;
  approvedBy: Pick<User, 'id' | 'name'> | null;
  approvedAt: string | null;
}

export type SalesOrderStatus = 'DRAFT' | 'CONFIRMED' | 'CANCELLED';

export interface SalesOrderItem {
  id: string;
  productId: string;
  product: Pick<Product, 'id' | 'name' | 'code' | 'unit'>;
  unit?: string | null;
  quantity: number;
  price: number;
  discount: number;
  taxRate?: number | null;
  taxAmount?: number | null;
  expiryDate?: string | null;
  batchNumber?: string | null;
  total: number;
  notes: string | null;
}

export interface SalesOrder {
  id: string;
  salesOrderNo: string;
  quotationId: string | null;
  quotation: Pick<Quotation, 'id' | 'quotationNo'> | null;
  customerId: string;
  customer: Pick<Customer, 'id' | 'name' | 'code'>;
  salesId: string | null;
  sales: Pick<User, 'id' | 'name'> | null;
  warehouseId?: string | null;
  channel?: 'REGULER' | 'INAPROC';
  status: SalesOrderStatus;
  orderDate: string;
  note: string | null;
  subtotal: number;

  discount: number;
  tax: number;
  grandTotal: number;
  items: SalesOrderItem[];
  createdAt: string;
  createdBy: Pick<User, 'id' | 'name'> | null;
  confirmedBy: Pick<User, 'id' | 'name'> | null;
  confirmedAt: string | null;
  invoices?: Pick<Invoice, 'id' | 'invoiceNo'>[];
}

export type InvoiceStatus =
  | 'UNPAID'
  | 'PARTIAL'
  | 'PAID'
  | 'CLOSED_WITH_ADJUSTMENT'
  | 'CANCELLED';

export interface InvoiceItem {
  id: string;
  productId: string;
  product: Pick<Product, 'id' | 'name' | 'code' | 'unit'>;
  unit?: string | null;
  quantity: number;
  price: number;
  discount: number;
  taxRate?: number | null;
  taxAmount?: number | null;
  expiryDate?: string | null;
  batchNumber?: string | null;
  total: number;
}

export interface Invoice {
  id: string;
  invoiceNo: string;
  salesOrderId: string;
  salesOrder: Pick<SalesOrder, 'id' | 'salesOrderNo' | 'items'>;
  customerId: string;
  customer: Pick<Customer, 'id' | 'name' | 'code'>;
  recipientName?: string | null;
  subject?: string | null;
  invoiceDate?: string;
  status: InvoiceStatus;
  dueDate: string | null;
  paidAt: string | null;
  subtotal: number;
  discount: number;
  tax: number;
  shippingCost?: number;
  cogsAmount?: number;
  grandTotal: number;
  note: string | null;
  introText?: string | null;
  paymentConditions?: string | null;
  // Nomor Seri Faktur Pajak dari e-Faktur DJP — diisi setelah invoice terbit
  nsfp: string | null;
  nsfpDate: string | null;
  createdAt: string;
  createdBy: Pick<User, 'id' | 'name'> | null;
  items?: InvoiceItem[];
  payments?: Pick<Payment, 'id' | 'amount' | 'paymentDate' | 'method'>[];
}

export type POStatus =
  | 'DRAFT'
  | 'ORDERED'
  | 'RECEIVED'
  | 'PARTIALLY_RECEIVED'
  | 'CANCELLED';

export interface POItem {
  id: string;
  productId: string;
  product: Pick<Product, 'id' | 'name' | 'code' | 'unit'>;
  quantity: number;
  price: number;
  discount: number;
  total: number;
}

export interface PurchaseOrder {
  id: string;
  purchaseOrderNo: string;
  vendorId: string;
  vendor: Pick<Vendor, 'id' | 'name' | 'code'>;
  buyerId: string | null;
  buyer: Pick<User, 'id' | 'name'> | null;
  status: POStatus;
  note: string | null;
  subtotal: number;
  discount: number;
  tax: number;
  grandTotal: number;
  items: POItem[];
  createdAt: string;
  createdBy: Pick<User, 'id' | 'name'> | null;
  vendorBills?: { id: string; vendorBillNo: string; status: string }[];
}

export interface POReceivingProgress {
  purchaseOrderId: string;
  purchaseOrderNo: string;
  status: POStatus;
  items: {
    purchaseOrderItemId: string;
    productId: string;
    productName: string;
    unit: string;
    // baseUnit + unitConversions: satuan dasar produk & daftar konversinya —
    // orderedQty/receivedQty/remainingQty di bawah SELALU dalam baseUnit.
    baseUnit: string;
    unitConversions: { unitName: string; conversionFactor: number; isBase: boolean }[];
    orderedQty: number;
    receivedQty: number;
    remainingQty: number;
  }[];
  vendorBills: {
    id: string;
    vendorBillNo: string;
    vendorInvoiceNo: string | null;
    billDate: string;
    status: string;
    grandTotal: number;
  }[];
}

export interface OotOrderItem {
  id: string;
  productId: string | null;
  product?: Pick<Product, 'id' | 'name' | 'code'> | null;
  namaObat: string;
  zatAktif: string;
  bentukSediaan: string;
  kekuatan: string;
  jumlah: number;
}

export interface OotOrder {
  id: string;
  letterNo: string;
  docCode: string;
  docTitle: string;
  letterDate: string;
  vendorId: string;
  vendor: Pick<Vendor, 'id' | 'code' | 'name' | 'address' | 'phone'>;
  note: string | null;
  introText?: string | null;
  items: OotOrderItem[];
  createdAt: string;
  createdBy: Pick<User, 'id' | 'name'> | null;
}

export interface IncomingOotLetter {
  id: string;
  letterNo: string;
  letterDate: string;
  docTitle: string | null;
  customerId: string;
  customer: Pick<Customer, 'id' | 'name' | 'code'>;
  salesOrderId: string | null;
  salesOrder?: Pick<SalesOrder, 'id' | 'salesOrderNo'> | null;
  attachmentUrl: string | null;
  note: string | null;
  createdAt: string;
  createdBy: Pick<User, 'id' | 'name'> | null;
}

export type PaymentMethod = 'CASH' | 'BANK_TRANSFER' | 'GIRO' | 'OTHER';

export interface Payment {
  id: string;
  paymentNo: string;
  invoiceId: string;
  invoice: Pick<Invoice, 'id' | 'invoiceNo' | 'salesOrder'>;
  customerId: string;
  customer: Pick<Customer, 'id' | 'name'>;
  paymentDate: string;
  amount: number;
  method: PaymentMethod;
  note: string | null;
  createdAt: string;
  createdBy: Pick<User, 'id' | 'name'> | null;
}

export type VendorBillStatus = 'UNPAID' | 'PARTIAL' | 'PAID' | 'CANCELLED';

export interface VendorBillItem {
  id: string;
  productId: string;
  product: Pick<Product, 'id' | 'name' | 'code' | 'unit'>;
  unit?: string | null;
  quantity: number;
  price: number;
  discount: number;
  taxRate?: number | null;
  taxAmount?: number | null;
  expiryDate?: string | null;
  batchNumber?: string | null;
  total: number;
}

export interface VendorBill {
  id: string;
  vendorBillNo: string;
  vendorInvoiceNo?: string | null;
  purchaseOrderId: string | null;
  purchaseOrder: Pick<PurchaseOrder, 'id' | 'purchaseOrderNo' | 'items'> | null;
  warehouseId?: string | null;
  warehouse?: Pick<Warehouse, 'id' | 'name'> | null;
  items?: VendorBillItem[];
  vendorId: string;
  vendor: Pick<Vendor, 'id' | 'name' | 'code'>;
  status: VendorBillStatus;
  dueDate: string | null;
  paidAt: string | null;
  subtotal: number;
  discount: number;
  tax: number;
  grandTotal: number;
  note: string | null;
  createdAt: string;
  createdBy: Pick<User, 'id' | 'name'> | null;
  vendorPayments?: Pick<VendorPayment, 'id' | 'amount' | 'paymentDate' | 'method'>[];
}

export type VendorPaymentMethod = 'CASH' | 'BANK_TRANSFER' | 'GIRO' | 'OTHER';

export interface VendorPayment {
  id: string;
  vendorPaymentNo: string;
  vendorBillId: string;
  vendorBill: Pick<VendorBill, 'id' | 'vendorBillNo' | 'purchaseOrder'>;
  vendorId: string;
  vendor: Pick<Vendor, 'id' | 'name'>;
  paymentDate: string;
  amount: number;
  method: VendorPaymentMethod;
  note: string | null;
  createdAt: string;
  createdBy: Pick<User, 'id' | 'name'> | null;
}

export interface VendorPricelistItem {
  id: string;
  productName: string;
  komposisi: string | null;
  kemasan: string | null;
  sediaan: string | null;
  hna: number | null;
  hnaPpn: number | null;
  het: number | null;
}

export interface VendorPricelist {
  id: string;
  vendorId: string;
  vendor: Pick<Vendor, 'id' | 'code' | 'name'>;
  fileName: string;
  filePath: string;
  fileType: string;
  note: string | null;
  uploadedAt: string;
  uploadedBy: Pick<User, 'id' | 'name'> | null;
  items: VendorPricelistItem[];
  _count?: { items: number };
}

export interface PriceCompareItem {
  productName: string;
  komposisi: string | null;
  kemasan: string | null;
  sediaan: string | null;
  vendors: {
    vendorId: string;
    vendorCode: string;
    vendorName: string;
    hna: number | null;
    hnaPpn: number | null;
    het: number | null;
    pricelistId: string;
    uploadedAt: string;
  }[];
}

// ─── ACCOUNTING ──────────────────────────────────────────────────

export type AccountType = 'ASSET' | 'LIABILITY' | 'EQUITY' | 'REVENUE' | 'EXPENSE';
export type JournalRefType = 'INVOICE' | 'PAYMENT' | 'VENDOR_BILL' | 'VENDOR_PAYMENT' | 'PAYROLL' | 'MANUAL_EXPENSE' | 'MANUAL_INCOME' | 'MANUAL' | 'OPENING_BALANCE' | 'FIXED_ASSET';

export interface ChartOfAccount {
  id: string;
  code: string;
  name: string;
  type: AccountType;
  isActive: boolean;
  description: string | null;
}

export interface JournalRefInfo {
  counterparty?: string;
  documentNo?: string;
}

export interface JournalEntryLine {
  id: string;
  debitAccount: ChartOfAccount;
  creditAccount: ChartOfAccount;
  amount: number;
  description: string | null;
}

export interface JournalEntry {
  id: string;
  date: string;
  description: string;
  refType: JournalRefType;
  refId: string | null;
  ref?: JournalRefInfo;
  createdBy: Pick<User, 'id' | 'name'> | null;
  lines: JournalEntryLine[];
  createdAt: string;
}

export interface LedgerRow {
  journalEntryId: string;
  date: string;
  refType: JournalRefType;
  description: string;
  lineDescription: string | null;
  side: 'DEBIT' | 'CREDIT';
  counterpartAccount: { code: string; name: string };
  counterparty?: string;
  documentNo?: string;
  amount: number;
  runningBalance: number;
}

export interface LedgerResult {
  account: { code: string; name: string; type: AccountType };
  openingBalance: number;
  rows: LedgerRow[];
  closingBalance: number;
}

export type PayrollStatus = 'DRAFT' | 'PAID';

export interface Payroll {
  id: string;
  employeeName: string;
  position: string | null;
  amount: number;
  payDate: string;
  period: string;
  status: PayrollStatus;
  note: string | null;
  cashBankAccountId?: string | null;
  cashBankAccount?: { code: string; name: string } | null;
  createdBy: Pick<User, 'id' | 'name'> | null;
  createdAt: string;
}

export interface ManualExpense {
  id: string;
  date: string;
  description: string;
  accountCode: string;
  accountName: string;
  amount: number;
  note: string | null;
  createdBy: Pick<User, 'id' | 'name'> | null;
  createdAt: string;
}

export interface ManualIncome {
  id: string;
  date: string;
  description: string;
  accountCode: string;
  accountName: string;
  amount: number;
  note: string | null;
  createdBy: Pick<User, 'id' | 'name'> | null;
  createdAt: string;
}

export interface CashflowProjectionDay {
  date: string;
  cashIn: number;
  cashOut: number;
  balance: number;
  isNegative: boolean;
}

export interface CashflowProjection {
  currentBalance: number;
  projection: CashflowProjectionDay[];
  warnings: CashflowProjectionDay[];
}

export interface MonthlyCashflow {
  month: number;
  cashIn: number;
  cashOut: number;
  net: number;
}

export type ApprovalStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export interface ApprovalLog {
  id: string;
  approverId: string | null;
  action: 'APPROVE' | 'REJECT';
  note: string | null;
  createdAt: string;
}

export interface Approval {
  id: string;
  module: string;
  referenceId: string;
  requestedById: string | null;
  requestedBy: Pick<User, 'id' | 'name' | 'email'> | null;
  status: ApprovalStatus;
  note: string | null;
  logs: ApprovalLog[];
  createdAt: string;
}

export interface AgingBucket {
  current: number;
  days1to30: number;
  days31to60: number;
  days61to90: number;
  daysOver90: number;
}

export interface ArAgingDetail extends AgingBucket {
  invoiceId: string;
  invoiceNo: string;
  customerId: string;
  customerName: string;
  dueDate: string | null;
  daysOverdue: number;
  amount: number;
}

export interface ArAgingByCustomer extends AgingBucket {
  customerId: string;
  customerName: string;
  total: number;
}

export interface ArAgingSummary extends AgingBucket {
  total: number;
}

export interface ArAgingResponse {
  summary: ArAgingSummary;
  byCustomer: ArAgingByCustomer[];
  details: ArAgingDetail[];
}

export interface ApAgingDetail extends AgingBucket {
  vendorBillId: string;
  vendorBillNo: string;
  vendorId: string;
  vendorName: string;
  dueDate: string | null;
  daysOverdue: number;
  amount: number;
}

export interface ApAgingByVendor extends AgingBucket {
  vendorId: string;
  vendorName: string;
  total: number;
}

export interface ApAgingResponse {
  summary: ArAgingSummary;
  byVendor: ApAgingByVendor[];
  details: ApAgingDetail[];
}