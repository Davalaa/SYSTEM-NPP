const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  console.log('--- Mulai membuat data dummy ---');

  // 1. Kategori Produk (Minimal 3)
  const categoriesData = [
    { code: 'CAT-ETH', name: 'Obat Keras (Ethical)', description: 'Obat dengan resep dokter' },
    { code: 'CAT-OTC', name: 'Obat Bebas (OTC)', description: 'Obat bebas dan bebas terbatas' },
    { code: 'CAT-MED', name: 'Alat Kesehatan & BMHP', description: 'Alkes & Bahan Medis Habis Pakai' },
  ];

  const categories = [];
  for (const cat of categoriesData) {
    const existing = await prisma.productCategory.findFirst({
      where: { OR: [{ code: cat.code }, { name: cat.name }] },
    });
    if (!existing) {
      const created = await prisma.productCategory.create({ data: cat });
      categories.push(created);
      console.log('✅ Kategori dibuat:', created.name);
    } else {
      categories.push(existing);
    }
  }

  // 2. Gudang (Warehouses)
  const warehousesData = [
    { code: 'WH-JKT', name: 'Gudang Pusat Jakarta', address: 'Jl. Kawasan Industri Pulo Gadung No. 12, Jakarta Timur' },
    { code: 'WH-SBY', name: 'Gudang Cabang Surabaya', address: 'Rungkut Industri III No. 45, Surabaya' },
    { code: 'WH-BDG', name: 'Gudang Transit Bandung', address: 'Jl. Soekarno Hatta No. 220, Bandung' },
  ];

  const warehouses = [];
  for (const wh of warehousesData) {
    const existing = await prisma.warehouse.findUnique({ where: { code: wh.code } });
    if (!existing) {
      const created = await prisma.warehouse.create({ data: wh });
      warehouses.push(created);
      console.log('✅ Gudang dibuat:', created.name);
    } else {
      warehouses.push(existing);
    }
  }

  // 3. Customers (Total 10)
  const customersData = [
    { code: 'CUST-001', name: 'RS Siloam Hospitals Semanggi', phone: '021-25528888', email: 'procurement@siloamhospitals.com', address: 'Jl. Garnisun Dalam No. 2-3, Karet Semanggi, Jakarta Selatan', city: 'Jakarta Selatan', npwp: '01.234.567.8-011.000', creditLimit: 500000000 },
    { code: 'CUST-002', name: 'Apotek K-24 Salemba', phone: '021-3912345', email: 'salemba@k24.co.id', address: 'Jl. Salemba Raya No. 45, Senen, Jakarta Pusat', city: 'Jakarta Pusat', npwp: '02.345.678.9-022.000', creditLimit: 150000000 },
    { code: 'CUST-003', name: 'RS Hermina Kemayoran', phone: '021-22608888', email: 'logistik.kmy@herminahospitals.com', address: 'Jl. Selangit B-10, Kemayoran, Jakarta Pusat', city: 'Jakarta Pusat', npwp: '03.456.789.0-033.000', creditLimit: 350000000 },
    { code: 'CUST-004', name: 'PT Kimia Farma Apotek Cabang Bandung', phone: '022-4201234', email: 'cabang.bandung@kimiafarma.co.id', address: 'Jl. Ir. H. Juanda No. 69, Dago, Bandung', city: 'Bandung', npwp: '04.567.890.1-044.000', creditLimit: 750000000 },
    { code: 'CUST-005', name: 'RS Mayapada Lebak Bulus', phone: '021-29217777', email: 'purchasing@mayapadahospital.com', address: 'Jl. Honoris Raya No. 6, Lebak Bulus, Jakarta Selatan', city: 'Jakarta Selatan', npwp: '05.678.901.2-055.000', creditLimit: 400000000 },
    { code: 'CUST-006', name: 'Apotek Century Healthcare Kelapa Gading', phone: '021-45851234', email: 'mkg@century-healthcare.com', address: 'Mall Kelapa Gading 3 Lt. Dasar, Jakarta Utara', city: 'Jakarta Utara', npwp: '06.789.012.3-066.000', creditLimit: 100000000 },
    { code: 'CUST-007', name: 'RS Mitra Keluarga Kelapa Gading', phone: '021-45852700', email: 'logistik.mkg@mitrakeluarga.com', address: 'Jl. Bukit Gading Raya Kav. 2, Kelapa Gading, Jakarta Utara', city: 'Jakarta Utara', npwp: '07.890.123.4-077.000', creditLimit: 450000000 },
    { code: 'CUST-008', name: 'PT Bunda Medik Healthcare System', phone: '021-31922005', email: 'procurement@bmhs.co.id', address: 'Jl. Teuku Cik Ditiro No. 28, Menteng, Jakarta Pusat', city: 'Jakarta Pusat', npwp: '08.901.234.5-088.000', creditLimit: 600000000 },
    { code: 'CUST-009', name: 'Apotek Guardian Grand Indonesia', phone: '021-23580000', email: 'gi@guardian.co.id', address: 'Grand Indonesia West Mall Lt. LG, Jakarta Pusat', city: 'Jakarta Pusat', npwp: '09.012.345.6-099.000', creditLimit: 120000000 },
    { code: 'CUST-010', name: 'RS Pondok Indah Puri Indah', phone: '021-25695200', email: 'procurement.puri@rspondokindah.co.id', address: 'Jl. Puri Indah Raya Blok S-2, Kembangan, Jakarta Barat', city: 'Jakarta Barat', npwp: '10.123.456.7-100.000', creditLimit: 550000000 },
  ];

  let custCount = 0;
  for (const c of customersData) {
    const existing = await prisma.customer.findFirst({ where: { OR: [{ code: c.code }, { name: c.name }] } });
    if (!existing) {
      await prisma.customer.create({ data: c });
      custCount++;
    }
  }
  console.log(`✅ Ditambahkan ${custCount} Customer baru.`);

  // 4. Vendors (Total 10)
  const vendorsData = [
    { code: 'VEND-001', name: 'PT Kalbe Farma Tbk', phone: '021-42873888', email: 'orders@kalbe.co.id', address: 'Jl. Letjen Suprapto Kav. 4, Cempaka Putih, Jakarta Pusat', city: 'Jakarta Pusat', npwp: '01.111.222.3-011.000', rating: 4.9 },
    { code: 'VEND-002', name: 'PT Sanbe Farma', phone: '022-6030222', email: 'cs@sanbe-farma.com', address: 'Jl. Taman Sari No. 10, Bandung', city: 'Bandung', npwp: '02.222.333.4-022.000', rating: 4.8 },
    { code: 'VEND-003', name: 'PT Dexa Medica', phone: '021-7454111', email: 'customercare@dexa-medica.com', address: 'Titan Center Kav. 9, Bintaro Jaya, Tangerang Selatan', city: 'Tangerang Selatan', npwp: '03.333.444.5-033.000', rating: 4.9 },
    { code: 'VEND-004', name: 'PT Tempo Scan Pacific Tbk', phone: '021-29208888', email: 'info@temposcan.com', address: 'Tempo Scan Tower Lt. 16, Jl. H.R. Rasuna Said, Jakarta Selatan', city: 'Jakarta Selatan', npwp: '04.444.555.6-044.000', rating: 4.7 },
    { code: 'VEND-005', name: 'PT Kimia Farma Tbk (Manufaktur)', phone: '021-3847709', email: 'sales@kimiafarma.co.id', address: 'Jl. Veteran No. 9, Gambir, Jakarta Pusat', city: 'Jakarta Pusat', npwp: '05.555.666.7-055.000', rating: 4.8 },
    { code: 'VEND-006', name: 'PT Novell Pharmaceutical Laboratories', phone: '021-5360888', email: 'marketing@novellpharm.com', address: 'Jl. Pos Pengumben Raya No. 8, Kebon Jeruk, Jakarta Barat', city: 'Jakarta Barat', npwp: '06.666.777.8-066.000', rating: 4.6 },
    { code: 'VEND-007', name: 'PT Phapros Tbk', phone: '024-8414068', email: 'marketing@phapros.co.id', address: 'Jl. Simongan No. 131, Semarang', city: 'Semarang', npwp: '07.777.888.9-077.000', rating: 4.7 },
    { code: 'VEND-008', name: 'PT Lapi Laboratories', phone: '021-5828888', email: 'sales@lapilaboratories.com', address: 'Gedung Lapi Lt. 4, Jl. Meruya Ilir Raya, Jakarta Barat', city: 'Jakarta Barat', npwp: '08.888.999.0-088.000', rating: 4.7 },
    { code: 'VEND-009', name: 'PT Fahrenheit (Pratapa Nirmala)', phone: '021-5512345', email: 'order@fahrenheit.co.id', address: 'Jl. Pembangunan III No. 36, Batu Ceper, Tangerang', city: 'Tangerang', npwp: '09.999.000.1-099.000', rating: 4.8 },
    { code: 'VEND-010', name: 'PT Combiphar', phone: '021-7207888', email: 'cs@combiphar.com', address: 'Office 8 Building Lt. 26, SCBD Lot 28, Jakarta Selatan', city: 'Jakarta Selatan', npwp: '10.000.111.2-100.000', rating: 4.8 },
  ];

  let vendCount = 0;
  for (const v of vendorsData) {
    const existing = await prisma.vendor.findFirst({ where: { OR: [{ code: v.code }, { name: v.name }] } });
    if (!existing) {
      await prisma.vendor.create({ data: v });
      vendCount++;
    }
  }
  console.log(`✅ Ditambahkan ${vendCount} Vendor baru.`);

  // 5. Products (Total 10)
  const ethCat = categories.find(c => c.code === 'CAT-ETH') || categories[0];
  const otcCat = categories.find(c => c.code === 'CAT-OTC') || categories[0];
  const medCat = categories.find(c => c.code === 'CAT-MED') || categories[0];

  const productsData = [
    { code: 'PRD-001', name: 'Amoxicillin Trihydrate 500 mg Kaplet', categoryId: ethCat?.id, unit: 'Box (100 Kaplet)', purchasePrice: 35000, sellingPrice: 52500, minimumStock: 50 },
    { code: 'PRD-002', name: 'Cefadroxil Monohydrate 500 mg Kapsul', categoryId: ethCat?.id, unit: 'Box (100 Kapsul)', purchasePrice: 65000, sellingPrice: 97500, minimumStock: 40 },
    { code: 'PRD-003', name: 'Omeprazole 20 mg Kapsul Enterik', categoryId: ethCat?.id, unit: 'Box (30 Kapsul)', purchasePrice: 18000, sellingPrice: 30000, minimumStock: 60 },
    { code: 'PRD-004', name: 'Paracetamol 500 mg Tablet (Panadol)', categoryId: otcCat?.id, unit: 'Box (100 Tablet)', purchasePrice: 85000, sellingPrice: 115000, minimumStock: 100 },
    { code: 'PRD-005', name: 'Sanmol Sirup 60 ml', categoryId: otcCat?.id, unit: 'Botol 60 ml', purchasePrice: 15000, sellingPrice: 22500, minimumStock: 80 },
    { code: 'PRD-006', name: 'Enervon-C Effervescent 10s', categoryId: otcCat?.id, unit: 'Tube (10 Tablet)', purchasePrice: 28000, sellingPrice: 38500, minimumStock: 70 },
    { code: 'PRD-007', name: 'Promag Tablet Hisap (Box 36s)', categoryId: otcCat?.id, unit: 'Box (36 Tablet)', purchasePrice: 22000, sellingPrice: 32000, minimumStock: 90 },
    { code: 'PRD-008', name: 'Masker Medis 3-Ply Earloop (Sensi)', categoryId: medCat?.id, unit: 'Box (50 Pcs)', purchasePrice: 24000, sellingPrice: 35000, minimumStock: 150 },
    { code: 'PRD-009', name: 'Jarum Suntik (Syringe) 3 cc Terumo', categoryId: medCat?.id, unit: 'Box (100 Pcs)', purchasePrice: 110000, sellingPrice: 155000, minimumStock: 40 },
    { code: 'PRD-010', name: 'Hand Sanitizer Alkohol 70% 500 ml Pump', categoryId: medCat?.id, unit: 'Botol 500 ml', purchasePrice: 32000, sellingPrice: 48000, minimumStock: 60 },
  ];

  let prodCount = 0;
  for (const p of productsData) {
    const existing = await prisma.product.findFirst({ where: { OR: [{ code: p.code }, { name: p.name }] } });
    if (!existing) {
      const createdProd = await prisma.product.create({ data: p });
      prodCount++;
      // Isi stok di gudang utama
      if (warehouses[0]) {
        await prisma.stockBalance.upsert({
          where: { productId_warehouseId: { productId: createdProd.id, warehouseId: warehouses[0].id } },
          update: { quantity: 150 },
          create: { productId: createdProd.id, warehouseId: warehouses[0].id, quantity: 150 },
        });
      }
    }
  }
  console.log(`✅ Ditambahkan ${prodCount} Produk baru beserta stok awal.`);

  const totalCust = await prisma.customer.count();
  const totalCat = await prisma.productCategory.count();
  const totalVend = await prisma.vendor.count();
  const totalProd = await prisma.product.count();
  const totalWh = await prisma.warehouse.count();

  console.log('--- DATA MASTER SEKARANG ---');
  console.log(`Total Customers: ${totalCust}`);
  console.log(`Total Categories: ${totalCat}`);
  console.log(`Total Vendors: ${totalVend}`);
  console.log(`Total Products: ${totalProd}`);
  console.log(`Total Warehouses: ${totalWh}`);
}

main()
  .catch(e => {
    console.error('Error seeding dummy:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
