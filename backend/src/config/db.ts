import mongoose from 'mongoose';
import { env } from './env.js';

export async function connectDB(): Promise<void> {
  if (mongoose.connection.readyState === 1) return;

  mongoose.set('strictQuery', true);
  await mongoose.connect(env.mongodbUri);
  console.log(`[MongoDB] Connected to ${env.mongodbUri}`);
}

export async function disconnectDB(): Promise<void> {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}
