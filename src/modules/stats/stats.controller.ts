import { Request, Response } from "express";
import mongoose from "mongoose";
import { connectDB } from "../../config/db";

function getDb() {
  const db = mongoose.connection.db;
  if (!db) {
    throw new Error("Database is not connected");
  }
  return db;
}

async function getCollectionAmountSum(
  collectionName: string,
  amountFields: string[],
): Promise<number> {
  const db = getDb();
  const collections = await db
    .listCollections({ name: collectionName })
    .toArray();

  if (collections.length === 0) {
    return 0;
  }

  const col = db.collection(collectionName);
  const docs = await col.find({}).toArray();

  return docs.reduce((sum, doc) => {
    for (const field of amountFields) {
      const val = doc[field];
      if (typeof val === "number" && !Number.isNaN(val)) {
        return sum + val;
      }
      if (typeof val === "string" && val.trim() !== "" && !Number.isNaN(Number(val))) {
        return sum + Number(val);
      }
    }
    return sum;
  }, 0);
}

export const getDashboardStats = async (
  _req: Request,
  res: Response,
): Promise<void> => {
  try {
    if (mongoose.connection.readyState !== 1) {
      await connectDB();
    }

    const db = getDb();
    const usersCollection = db.collection("user");
    const donationsCollection = db.collection("donations");

    const [totalUsers, totalRequests, totalFunds] = await Promise.all([
      usersCollection.countDocuments({}),
      donationsCollection.countDocuments({}),
      getCollectionAmountSum("funds", ["amount", "totalAmount", "fundAmount"]),
    ]);

    res.status(200).json({
      success: true,
      data: {
        totalUsers,
        totalRequests,
        totalFunds,
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to load dashboard overview stats",
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
};