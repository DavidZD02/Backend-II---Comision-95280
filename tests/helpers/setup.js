import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";

export const TEST_JWT_SECRET = "secreto-de-pruebas";

export const setupTestApp = async () => {
  const mongoServer = await MongoMemoryServer.create();
  process.env.NODE_ENV = "test";
  process.env.MONGO_URL = mongoServer.getUri();
  process.env.JWT_SECRET = TEST_JWT_SECRET;
  process.env.JWT_EXPIRES_IN = "1h";

  const { default: app } = await import("../../src/app.js");
  const { default: User } = await import("../../src/models/User.js");

  await mongoose.connect(process.env.MONGO_URL);
  await User.init(); // crea el índice unique de email

  const teardown = async () => {
    await mongoose.disconnect();
    await mongoServer.stop();
  };

  return { app, User, teardown };
};