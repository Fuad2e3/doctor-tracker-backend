import { connectDB, disconnectDB } from '../config/db';
import { seedDatabase } from './seedData';

async function main() {
  const forceReset = process.argv.includes('--reset');
  await connectDB();
  const result = await seedDatabase(forceReset);
  console.log('[Seed] Completed:', result);
  await disconnectDB();
}

main().catch((err) => {
  console.error('[Seed] Failed:', err);
  process.exit(1);
});
