// Dijalankan sebelum tiap file integration test — pastikan DATABASE_URL
// mengarah ke database TEST (npp_ai_business_system_test), bukan database
// live, walaupun ada .env lain yang ke-load duluan.
import * as dotenv from 'dotenv';
import * as path from 'path';

dotenv.config({ path: path.resolve(__dirname, '../../.env.test'), override: true });

if (!process.env.DATABASE_URL?.includes('_test')) {
  throw new Error(
    'DATABASE_URL integration test tidak mengarah ke database test (harus mengandung "_test"). ' +
      'Cek backend/.env.test — pastikan tidak sengaja mengarah ke database live.',
  );
}
