import { Request, Response } from "express";
import { ObjectId } from "mongodb";
import mongoose from "mongoose";
import { connectDB } from "../../config/db";

function getUsersCollection() {
  const db = mongoose.connection.db;
  if (!db) {
    throw new Error("Database is not connected");
  }
  return db.collection("user");
}

function getParamId(rawId: string | string[] | undefined): string {
  if (Array.isArray(rawId)) {
    return rawId[0] ?? "";
  }
  return rawId ?? "";
}

function buildIdFilter(id: string): Record<string, unknown> {
  if (ObjectId.isValid(id)) {
    return {
      $or: [
        { _id: new ObjectId(id) },
        { _id: id as unknown as ObjectId },
        { id },
      ],
    };
  }
  return { $or: [{ _id: id as unknown as ObjectId }, { id }] };
}

export const getAllUsers = async (req: Request, res: Response): Promise<void> => {
  try {
    if (mongoose.connection.readyState !== 1) {
      await connectDB();
    }
    const usersCollection = getUsersCollection();

    const status = req.query.status as string | undefined;
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.max(1, Number(req.query.limit) || 5);
    const skip = (page - 1) * limit;

    const filter: Record<string, string> = {};
    if (status === "active" || status === "blocked") {
      filter.status = status;
    }

    const [rawUsers, total] = await Promise.all([
      usersCollection
        .find(filter, {
          projection: {
            name: 1,
            email: 1,
            image: 1,
            role: 1,
            status: 1,
            createdAt: 1,
          },
        })
        .sort({ createdAt: -1, _id: -1 })
        .skip(skip)
        .limit(limit)
        .toArray(),
      usersCollection.countDocuments(filter),
    ]);

    const totalPages = Math.max(1, Math.ceil(total / limit));

    const users = rawUsers.map((u) => ({
      _id: String(u._id),
      name: u.name ?? "Unnamed User",
      email: u.email ?? "",
      image: u.image ?? null,
      role: u.role === "admin" || u.role === "volunteer" ? u.role : "donor",
      status: u.status === "blocked" ? "blocked" : "active",
    }));

    res.status(200).json({
      success: true,
      data: users,
      pagination: {
        total,
        page,
        limit,
        totalPages,
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to fetch users",
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
};

export const updateUserStatus = async (
  req: Request,
  res: Response,
): Promise<void> => {
  try {
    const id = getParamId(req.params.id);
    const { status } = req.body as { status?: string };

    if (!id) {
      res.status(400).json({ success: false, message: "Invalid user id" });
      return;
    }

    if (status !== "active" && status !== "blocked") {
      res.status(400).json({ success: false, message: "Invalid status" });
      return;
    }

    if (mongoose.connection.readyState !== 1) {
      await connectDB();
    }
    const usersCollection = getUsersCollection();

    const result = await usersCollection.findOneAndUpdate(
      buildIdFilter(id),
      { $set: { status, updatedAt: new Date() } },
      {
        returnDocument: "after",
        projection: { name: 1, email: 1, image: 1, role: 1, status: 1 },
      },
    );

    if (!result) {
      res.status(404).json({ success: false, message: "User not found" });
      return;
    }

    res.status(200).json({
      success: true,
      data: {
        _id: String(result._id),
        name: result.name,
        email: result.email,
        image: result.image ?? null,
        role: result.role ?? "donor",
        status: result.status ?? status,
      },
    });
  } catch {
    res.status(500).json({ success: false, message: "Failed to update status" });
  }
};

export const updateUserRole = async (
  req: Request,
  res: Response,
): Promise<void> => {
  try {
    const id = getParamId(req.params.id);
    const { role } = req.body as { role?: string };

    if (!id) {
      res.status(400).json({ success: false, message: "Invalid user id" });
      return;
    }

    if (role !== "donor" && role !== "volunteer" && role !== "admin") {
      res.status(400).json({ success: false, message: "Invalid role" });
      return;
    }

    if (mongoose.connection.readyState !== 1) {
      await connectDB();
    }
    const usersCollection = getUsersCollection();

    const result = await usersCollection.findOneAndUpdate(
      buildIdFilter(id),
      { $set: { role, updatedAt: new Date() } },
      {
        returnDocument: "after",
        projection: { name: 1, email: 1, image: 1, role: 1, status: 1 },
      },
    );

    if (!result) {
      res.status(404).json({ success: false, message: "User not found" });
      return;
    }

    res.status(200).json({
      success: true,
      data: {
        _id: String(result._id),
        name: result.name,
        email: result.email,
        image: result.image ?? null,
        role: result.role ?? role,
        status: result.status ?? "active",
      },
    });
  } catch {
    res.status(500).json({ success: false, message: "Failed to update role" });
  }
};


export const searchDonors = async (
  req: Request,
  res: Response,
): Promise<void> => {
  try {
    if (mongoose.connection.readyState !== 1) {
      await connectDB();
    }
    const usersCollection = getUsersCollection();

    const bloodGroup = String(req.query.bloodGroup || "").trim();
    const district = String(req.query.district || "").trim();
    const upazila = String(req.query.upazila || "").trim();

    if (!bloodGroup && !district && !upazila) {
      res.status(200).json({
        success: true,
        data: [],
      });
      return;
    }

    const filter: Record<string, unknown> = {
      status: { $ne: "blocked" },
    };

    if (bloodGroup) {
      filter.bloodGroup = bloodGroup;
    }

    if (district) {
      filter.$and = [
        ...(Array.isArray(filter.$and) ? filter.$and : []),
        {
          $or: [{ district }, { recipientDistrict: district }],
        },
      ];
    }

    if (upazila) {
      filter.$and = [
        ...(Array.isArray(filter.$and) ? filter.$and : []),
        {
          $or: [{ upazila }, { recipientUpazila: upazila }],
        },
      ];
    }

    const donors = await usersCollection
      .find(filter, {
        projection: {
          name: 1,
          email: 1,
          image: 1,
          role: 1,
          status: 1,
          bloodGroup: 1,
          district: 1,
          upazila: 1,
          recipientDistrict: 1,
          recipientUpazila: 1,
        },
      })
      .sort({ createdAt: -1, _id: -1 })
      .toArray();

    res.status(200).json({
      success: true,
      data: donors.map((u) => ({
        _id: String(u._id),
        name: u.name ?? "Unnamed User",
        email: u.email ?? "",
        image: u.image ?? null,
        role: u.role === "admin" || u.role === "volunteer" ? u.role : "donor",
        status: u.status === "blocked" ? "blocked" : "active",
        bloodGroup: u.bloodGroup ?? "",
        district: u.district ?? u.recipientDistrict ?? "",
        upazila: u.upazila ?? u.recipientUpazila ?? "",
      })),
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to search donors",
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
};