"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const client_1 = require("@prisma/client");
const prisma = new client_1.PrismaClient();
async function main() {
    const result = await prisma.companySetting.updateMany({
        data: { logoBase64: null },
    });
    console.log(`Logo dihapus dari ${result.count} record.`);
}
main()
    .catch(console.error)
    .finally(() => prisma.$disconnect());
//# sourceMappingURL=clear-logo.js.map