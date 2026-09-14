import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function testUpdate() {
  const id = "some-product-id"; // We will find a product first
  
  const p = await prisma.product.findFirst({
    where: { unit: 'BOX' },
    include: { unitConversions: true }
  });

  if (!p) {
    console.log("No product with unit BOX");
    return;
  }

  console.log("Testing on product:", p.id, p.name);
  console.log("Current conversions:", p.unitConversions);

  // Let's create a dummy conversion "PCS" if it doesn't exist
  const existingPcs = p.unitConversions.find(u => u.unitName.toUpperCase() === 'PCS');
  if (!existingPcs) {
    await prisma.productUnitConversion.create({
      data: {
        productId: p.id,
        unitName: 'PCS',
        conversionFactor: 10,
        isBase: false
      }
    });
    console.log("Created dummy PCS conversion");
  }

  try {
    await prisma.$transaction(async (tx) => {
      const dto = { unit: 'PCS' };
      const current = p;

      if (dto.unit && current && dto.unit !== current.unit) {
        const clash = await tx.productUnitConversion.findUnique({
          where: { productId_unitName: { productId: p.id, unitName: dto.unit } },
        });

        console.log("Clash found:", clash);

        if (clash && !clash.isBase) {
          console.log("Deleting clash:", clash.id);
          await tx.productUnitConversion.delete({ where: { id: clash.id } });
        }

        const baseUnit = await tx.productUnitConversion.findFirst({
          where: { productId: p.id, isBase: true },
        });

        console.log("Base unit found:", baseUnit);

        if (baseUnit) {
          console.log("Updating base unit to:", dto.unit);
          await tx.productUnitConversion.update({
            where: { id: baseUnit.id },
            data: { unitName: dto.unit },
          });
        }
      }
      
      // Rollback the transaction to avoid messing up the DB
      throw new Error("ROLLBACK");
    });
  } catch (e) {
    console.log("Transaction finished:", e.message);
  }
}

testUpdate().finally(() => prisma.$disconnect());
