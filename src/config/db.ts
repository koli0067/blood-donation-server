import dns from "node:dns";
dns.setServers(["8.8.8.8", "1.1.1.1"]);

import mongoose from "mongoose";
import { env } from "./env";

export const connectDB = async (): Promise<void> => {
  if (!env.mongodbUri) {
    throw new Error("MONGODB_URI is missing in environment variables");
  }

  await mongoose.connect(env.mongodbUri);
  console.log("MongoDB connected successfully");
};