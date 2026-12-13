import mongoose from 'mongoose';

let connecting: Promise<typeof mongoose> | undefined;

export default async function dbConnect() {
  if (mongoose.connection.readyState === 1) return mongoose;

  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error('MONGODB_URI is required');

  connecting ??= mongoose.connect(uri, {
    maxPoolSize: 10,
    serverSelectionTimeoutMS: 8000,
  }).finally(() => { connecting = undefined; });
  return connecting;
}
