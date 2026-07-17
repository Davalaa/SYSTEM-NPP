const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function checkColumns() {
  try {
    const expenses = await prisma.$queryRaw`DESCRIBE manual_expenses`;
    console.log('manual_expenses columns:', JSON.stringify(expenses, null, 2));
    
    // Check if manual_income exists
    const tables = await prisma.$queryRaw`SHOW TABLES LIKE 'manual_income'`;
    console.log('\nmanual_income table:', JSON.stringify(tables, null, 2));
    
    if (tables.length > 0) {
      const income = await prisma.$queryRaw`DESCRIBE manual_income`;
      console.log('manual_income columns:', JSON.stringify(income, null, 2));
    }
  } catch (e) {
    console.error('Error:', e.message);
  } finally {
    await prisma.$disconnect();
  }
}

checkColumns();
