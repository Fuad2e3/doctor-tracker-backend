import mongoose from 'mongoose';
import { env } from './env';

interface MongooseCache {
  conn: typeof mongoose | null;
  promise: Promise<typeof mongoose> | null;
}

declare global {
  // eslint-disable-next-line no-var
  var __mongooseCache: MongooseCache | undefined;
}

const cache: MongooseCache = global.__mongooseCache ?? {
  conn: null,
  promise: null,
};
global.__mongooseCache = cache;

let memoryServer: { stop: () => Promise<boolean>; getUri: () => string } | null = null;

/**
 * Connect to MongoDB with connection caching for serverless/local reuse.
 * Supports an in-memory MongoDB fallback when USE_MEMORY_DB=true (non-production).
 */
export async function connectDB(): Promise<typeof mongoose> {
  if (cache.conn && mongoose.connection.readyState === 1) {
    return cache.conn;
  }

  if (!cache.promise) {
    let uri = env.MONGODB_URI;

    if (env.USE_MEMORY_DB && env.NODE_ENV !== 'production') {
      const { MongoMemoryServer } = await import('mongodb-memory-server');
      if (!memoryServer) {
        memoryServer = await MongoMemoryServer.create();
      }
      uri = memoryServer.getUri();
      console.log('[DB] Using in-memory MongoDB instance for local preview');
    }

    mongoose.set('strictQuery', true);
    cache.promise = mongoose.connect(uri, {
      maxPoolSize: 10,
      serverSelectionTimeoutMS: 10000,
    });
  }

  cache.conn = await cache.promise;
  return cache.conn;
}

/**
 * Gracefully close Mongoose and any active in-memory MongoDB server.
 */
export async function disconnectDB(): Promise<void> {
  await mongoose.disconnect();
  cache.conn = null;
  cache.promise = null;
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}
