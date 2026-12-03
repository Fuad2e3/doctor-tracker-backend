import app from './app';
import { connectDB, disconnectDB } from './config/db';
import { env } from './config/env';
import { User } from './models/User';
import { seedDatabase } from './seed/seedData';

async function bootstrap() {
  await connectDB();

  if (env.USE_MEMORY_DB && env.NODE_ENV !== 'production') {
    const userCount = await User.countDocuments();
    if (userCount === 0) {
      const seeded = await seedDatabase(false);
      console.log('[Server] Auto-seeded in-memory MongoDB:', seeded);
    }
  }

  const server = app.listen(env.PORT, () => {
    console.log(
      `[Server] Doctor Tracker API listening on http://localhost:${env.PORT} (${env.NODE_ENV})`
    );
  });

  const shutdown = async (signal: string) => {
    console.log(`[Server] ${signal} received, shutting down gracefully...`);
    server.close(async () => {
      await disconnectDB();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => {
    void shutdown('SIGINT');
  });
  process.on('SIGTERM', () => {
    void shutdown('SIGTERM');
  });
}

bootstrap().catch((err) => {
  console.error('[Server] Startup error:', err);
  process.exit(1);
});
