import mongoose from "mongoose";

const globalForMongoose = globalThis;

export async function connectToDatabase() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("Database is not configured. Set MONGODB_URI in .env.local.");
  if (mongoose.connection.readyState === 1) return mongoose;
  if (!globalForMongoose.mongooseConnection || mongoose.connection.readyState === 0) {
    globalForMongoose.mongooseConnection = mongoose.connect(uri, {
      dbName: process.env.MONGODB_DB?.trim() || "mitrashop",
      bufferCommands: false,
    });
  }
  try {
    await globalForMongoose.mongooseConnection;
  } catch (error) {
    globalForMongoose.mongooseConnection = null;
    throw new Error(`Could not connect to MongoDB: ${error.message}`);
  }
  return mongoose;
}

export function slugify(value) {
  return String(value || "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}
