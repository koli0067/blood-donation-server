import { Request, Response } from "express";
import { ObjectId, type Document } from "mongodb";
import mongoose from "mongoose";
import { connectDB } from "../../config/db";

type DonationStatus = "pending" | "inprogress" | "done" | "canceled";

function getDonationsCollection() {
  const db = mongoose.connection.db;
  if (!db) {
    throw new Error("Database is not connected");
  }
  return db.collection("donations");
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

function normalizeStatus(status: unknown): DonationStatus {
  if (
    status === "pending" ||
    status === "inprogress" ||
    status === "done" ||
    status === "canceled"
  ) {
    return status;
  }
  return "pending";
}

function isRequesterOwner(
  donation: Document,
  userEmail: unknown,
  userId: unknown,
) {
  const requesterEmail = String(
    donation.requesterEmail || donation.donorEmail || "",
  )
    .trim()
    .toLowerCase();
  const authenticatedEmail = String(userEmail || "")
    .trim()
    .toLowerCase();
  const requesterId = String(donation.userId || "").trim();
  const authenticatedId = String(userId || "").trim();

  return (
    (Boolean(requesterEmail && authenticatedEmail) &&
      requesterEmail === authenticatedEmail) ||
    (Boolean(requesterId && authenticatedId) && requesterId === authenticatedId)
  );
}

export const getAllDonationRequests = async (
  req: Request,
  res: Response,
): Promise<void> => {
  try {
    if (mongoose.connection.readyState !== 1) {
      await connectDB();
    }
    const donationsCollection = getDonationsCollection();

    const statusParam = req.query.status as string | undefined;
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.max(1, Number(req.query.limit) || 5);
    const skip = (page - 1) * limit;

    const filter: Record<string, string> = {};
    if (
      statusParam === "pending" ||
      statusParam === "inprogress" ||
      statusParam === "done" ||
      statusParam === "canceled"
    ) {
      filter.status = statusParam;
    }

    const [rawDocs, total] = await Promise.all([
      donationsCollection
        .find(filter)
        .sort({ createdAt: -1, _id: -1 })
        .skip(skip)
        .limit(limit)
        .toArray(),
      donationsCollection.countDocuments(filter),
    ]);

    const totalPages = Math.max(1, Math.ceil(total / limit));

    const data = rawDocs.map((doc) => ({
      _id: String(doc._id),
      recipientName: doc.recipientName ?? "Unknown Recipient",
      recipientDistrict: doc.recipientDistrict ?? doc.district ?? "",
      recipientUpazila: doc.recipientUpazila ?? doc.upazila ?? "",
      hospitalName: doc.hospitalName ?? "",
      fullAddress: doc.fullAddress ?? "",
      bloodGroup: doc.bloodGroup ?? "",
      donationDate: doc.donationDate ?? "",
      donationTime: doc.donationTime ?? "",
      requestMessage: doc.requestMessage ?? "",
      status: normalizeStatus(doc.status),
      requesterName: doc.requesterName ?? doc.donorName ?? "",
      requesterEmail: doc.requesterEmail ?? doc.donorEmail ?? "",
      donorInfo: doc.donorInfo ?? null,
    }));

    res.status(200).json({
      success: true,
      data,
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
      message: "Failed to fetch donation requests",
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
};

export const getMyDonationRequests = async (
  req: Request,
  res: Response,
): Promise<void> => {
  try {
    if (mongoose.connection.readyState !== 1) {
      await connectDB();
    }
    const donationsCollection = getDonationsCollection();

    const email = String(req.query.email || "")
      .trim()
      .toLowerCase();

    if (!email) {
      res.status(400).json({
        success: false,
        message: "Requester email is required",
      });
      return;
    }

    const statusParam = req.query.status as string | undefined;
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.max(1, Number(req.query.limit) || 5);
    const skip = (page - 1) * limit;

    const filter: Record<string, unknown> = {
      requesterEmail: email,
    };

    if (
      statusParam === "pending" ||
      statusParam === "inprogress" ||
      statusParam === "done" ||
      statusParam === "canceled"
    ) {
      filter.status = statusParam;
    }

    const [rawDocs, total] = await Promise.all([
      donationsCollection
        .find(filter)
        .sort({ createdAt: -1, _id: -1 })
        .skip(skip)
        .limit(limit)
        .toArray(),
      donationsCollection.countDocuments(filter),
    ]);

    const totalPages = Math.max(1, Math.ceil(total / limit));

    const data = rawDocs.map((doc) => ({
      _id: String(doc._id),
      recipientName: doc.recipientName ?? "Unknown Recipient",
      recipientDistrict: doc.recipientDistrict ?? doc.district ?? "",
      recipientUpazila: doc.recipientUpazila ?? doc.upazila ?? "",
      hospitalName: doc.hospitalName ?? "",
      fullAddress: doc.fullAddress ?? "",
      bloodGroup: doc.bloodGroup ?? "",
      donationDate: doc.donationDate ?? "",
      donationTime: doc.donationTime ?? "",
      requestMessage: doc.requestMessage ?? "",
      status: normalizeStatus(doc.status),
      requesterName: doc.requesterName ?? doc.donorName ?? "",
      requesterEmail: doc.requesterEmail ?? doc.donorEmail ?? "",
      donorInfo: doc.donorInfo ?? null,
    }));

    res.status(200).json({
      success: true,
      data,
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
      message: "Failed to fetch my donation requests",
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
};

export const createDonationRequest = async (
  req: Request,
  res: Response,
): Promise<void> => {
  try {
    if (mongoose.connection.readyState !== 1) {
      await connectDB();
    }

    const db = mongoose.connection.db;
    if (!db) {
      throw new Error("Database is not connected");
    }
    const authUser = res.locals.authUser;
    if (!authUser) {
      res.status(401).json({ success: false, message: "Authentication required" });
      return;
    }
    if (
      authUser.role !== "admin" &&
      authUser.role !== "donor" &&
      authUser.role !== "volunteer"
    ) {
      res.status(403).json({ success: false, message: "Not allowed to create requests" });
      return;
    }

    const body = req.body as {
      requesterName?: string;
      requesterEmail?: string;
      recipientName?: string;
      recipientDistrict?: string;
      recipientUpazila?: string;
      hospitalName?: string;
      fullAddress?: string;
      bloodGroup?: string;
      donationDate?: string;
      donationTime?: string;
      requestMessage?: string;
    };

    const requesterEmail = authUser.email;

    if (requesterEmail) {
      const userDoc = await db
        .collection("user")
        .findOne({ email: requesterEmail });

      if (userDoc && userDoc.status === "blocked") {
        res.status(403).json({
          success: false,
          message: "Blocked users are not allowed to create donation requests",
        });
        return;
      }
    }

    if (
      !body.recipientName?.trim() ||
      !body.recipientDistrict?.trim() ||
      !body.recipientUpazila?.trim() ||
      !body.bloodGroup?.trim()
    ) {
      res.status(400).json({
        success: false,
        message:
          "Recipient name, district, upazila, and blood group are required",
      });
      return;
    }

    const newRequest = {
      requesterName: authUser.name?.trim() || "Donor",
      requesterEmail,
      recipientName: body.recipientName.trim(),
      recipientDistrict: body.recipientDistrict.trim(),
      recipientUpazila: body.recipientUpazila.trim(),
      hospitalName: body.hospitalName?.trim() || "",
      fullAddress: body.fullAddress?.trim() || "",
      bloodGroup: body.bloodGroup.trim(),
      donationDate: body.donationDate?.trim() || "",
      donationTime: body.donationTime?.trim() || "",
      requestMessage: body.requestMessage?.trim() || "",
      status: "pending" as DonationStatus,
      donorInfo: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const insertResult = await db
      .collection("donations")
      .insertOne(newRequest);

    res.status(201).json({
      success: true,
      message: "Donation request created successfully",
      data: {
        _id: String(insertResult.insertedId),
        ...newRequest,
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to create donation request",
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
};

export const updateDonationRequest = async (
  req: Request,
  res: Response,
): Promise<void> => {
  try {
    const id = getParamId(req.params.id);
    if (!id) {
      res.status(400).json({ success: false, message: "Invalid request id" });
      return;
    }

    if (mongoose.connection.readyState !== 1) {
      await connectDB();
    }
    const donationsCollection = getDonationsCollection();
    const authUser = res.locals.authUser;

    if (!authUser) {
      res.status(401).json({ success: false, message: "Authentication required" });
      return;
    }

    const existing = await donationsCollection.findOne(buildIdFilter(id));
    if (!existing) {
      res
        .status(404)
        .json({ success: false, message: "Donation request not found" });
      return;
    }

    if (
      authUser.role !== "admin" &&
      !isRequesterOwner(existing, authUser.email, authUser.id)
    ) {
      res.status(403).json({
        success: false,
        message: "You can only edit your own donation requests",
      });
      return;
    }

    const body = req.body as {
      recipientName?: string;
      recipientDistrict?: string;
      recipientUpazila?: string;
      hospitalName?: string;
      fullAddress?: string;
      bloodGroup?: string;
      donationDate?: string;
      donationTime?: string;
      requestMessage?: string;
    };

    const updateFields: Record<string, unknown> = {
      updatedAt: new Date(),
    };

    if (typeof body.recipientName === "string") {
      updateFields.recipientName = body.recipientName.trim();
    }
    if (typeof body.recipientDistrict === "string") {
      updateFields.recipientDistrict = body.recipientDistrict.trim();
    }
    if (typeof body.recipientUpazila === "string") {
      updateFields.recipientUpazila = body.recipientUpazila.trim();
    }
    if (typeof body.hospitalName === "string") {
      updateFields.hospitalName = body.hospitalName.trim();
    }
    if (typeof body.fullAddress === "string") {
      updateFields.fullAddress = body.fullAddress.trim();
    }
    if (typeof body.bloodGroup === "string") {
      updateFields.bloodGroup = body.bloodGroup.trim();
    }
    if (typeof body.donationDate === "string") {
      updateFields.donationDate = body.donationDate.trim();
    }
    if (typeof body.donationTime === "string") {
      updateFields.donationTime = body.donationTime.trim();
    }
    if (typeof body.requestMessage === "string") {
      updateFields.requestMessage = body.requestMessage.trim();
    }

    const updated = await donationsCollection.findOneAndUpdate(
      buildIdFilter(id),
      { $set: updateFields },
      { returnDocument: "after" },
    );

    if (!updated) {
      res
        .status(404)
        .json({ success: false, message: "Donation request not found" });
      return;
    }

    res.status(200).json({
      success: true,
      message: "Donation request updated successfully",
      data: {
        ...updated,
        _id: String((updated as { _id?: unknown })._id ?? id),
      },
    });
  } catch {
    res
      .status(500)
      .json({ success: false, message: "Failed to update donation request" });
  }
};

// export const updateDonationStatus = async (
//   req: Request,
//   res: Response,
// ): Promise<void> => {
//   try {
//     const id = getParamId(req.params.id);
//     const { status } = req.body as { status?: string };

//     if (!id) {
//       res.status(400).json({ success: false, message: "Invalid request id" });
//       return;
//     }

//     if (
//       status !== "pending" &&
//       status !== "inprogress" &&
//       status !== "done" &&
//       status !== "canceled"
//     ) {
//       res.status(400).json({ success: false, message: "Invalid status" });
//       return;
//     }

//     if (mongoose.connection.readyState !== 1) {
//       await connectDB();
//     }
//     const donationsCollection = getDonationsCollection();

//     const updated = await donationsCollection.findOneAndUpdate(
//       buildIdFilter(id),
//       { $set: { status, updatedAt: new Date() } },
//       { returnDocument: "after" },
//     );

//     if (!updated) {
//       res
//         .status(404)
//         .json({ success: false, message: "Donation request not found" });
//       return;
//     }

//     res.status(200).json({
//       success: true,
//       data: {
//         _id: String(updated._id),
//         status: normalizeStatus(updated.status),
//       },
//     });
//   } catch {
//     res
//       .status(500)
//       .json({ success: false, message: "Failed to update donation status" });
//   }
// };


export const updateDonationStatus = async (
  req: Request,
  res: Response,
): Promise<void> => {
  try {
    const id = getParamId(req.params.id);
    const authUser = res.locals.authUser;
    const { status, donorInfo } = req.body as {
      status?: string;
      donorInfo?: { name?: string; email?: string } | null;
    };

    if (!authUser) {
      res.status(401).json({ success: false, message: "Authentication required" });
      return;
    }

    if (!id) {
      res.status(400).json({ success: false, message: "Invalid request id" });
      return;
    }

    if (
      status !== "pending" &&
      status !== "inprogress" &&
      status !== "done" &&
      status !== "canceled"
    ) {
      res.status(400).json({ success: false, message: "Invalid status" });
      return;
    }

    if (mongoose.connection.readyState !== 1) {
      await connectDB();
    }
    const donationsCollection = getDonationsCollection();
    const existing = await donationsCollection.findOne(buildIdFilter(id));

    if (!existing) {
      res
        .status(404)
        .json({ success: false, message: "Donation request not found" });
      return;
    }

    if (authUser.role !== "admin" && authUser.role !== "volunteer") {
      const requesterEmail = String(
        existing.requesterEmail || existing.donorEmail || "",
      )
        .trim()
        .toLowerCase();

      if (authUser.role !== "donor") {
        res.status(403).json({ success: false, message: "Not allowed to update request status" });
        return;
      }

      if (status === "inprogress") {
        if (requesterEmail === authUser.email || existing.status !== "pending") {
          res.status(403).json({ success: false, message: "You cannot respond to this request" });
          return;
        }
      } else if (
        (status !== "done" && status !== "canceled") ||
        requesterEmail !== authUser.email
      ) {
        res.status(403).json({
          success: false,
          message: "You can only update the status of your own request",
        });
        return;
      }
    }

    const updateFields: Record<string, unknown> = {
      status,
      updatedAt: new Date(),
    };

    if (status === "inprogress" && authUser.role === "donor") {
      updateFields.donorInfo = {
        name: authUser.name?.trim() || "Donor",
        email: authUser.email,
      };
    } else if (status === "inprogress" && donorInfo?.email) {
      updateFields.donorInfo = {
        name: donorInfo.name?.trim() || "Donor",
        email: donorInfo.email.trim().toLowerCase(),
      };
    }

    const updated = await donationsCollection.findOneAndUpdate(
      buildIdFilter(id),
      { $set: updateFields },
      { returnDocument: "after" },
    );

    if (!updated) {
      res
        .status(404)
        .json({ success: false, message: "Donation request not found" });
      return;
    }

    res.status(200).json({
      success: true,
      data: {
        _id: String(updated._id),
        status: normalizeStatus(updated.status),
        donorInfo: updated.donorInfo ?? null,
      },
    });
  } catch {
    res
      .status(500)
      .json({ success: false, message: "Failed to update donation status" });
  }
};

export const deleteDonationRequest = async (
  req: Request,
  res: Response,
): Promise<void> => {
  try {
    const id = getParamId(req.params.id);

    if (!id) {
      res.status(400).json({ success: false, message: "Invalid request id" });
      return;
    }

    if (mongoose.connection.readyState !== 1) {
      await connectDB();
    }
    const donationsCollection = getDonationsCollection();

    const authUser = res.locals.authUser;
    if (!authUser) {
      res.status(401).json({ success: false, message: "Authentication required" });
      return;
    }

    const existing = await donationsCollection.findOne(buildIdFilter(id));
    if (!existing) {
      res
        .status(404)
        .json({ success: false, message: "Donation request not found" });
      return;
    }

    if (
      authUser.role !== "admin" &&
      !isRequesterOwner(existing, authUser.email, authUser.id)
    ) {
      res.status(403).json({
        success: false,
        message: "You can only delete your own donation requests",
      });
      return;
    }

    const deleted = await donationsCollection.findOneAndDelete(
      buildIdFilter(id),
    );

    if (!deleted) {
      res
        .status(404)
        .json({ success: false, message: "Donation request not found" });
      return;
    }

    res.status(200).json({
      success: true,
      message: "Donation request deleted successfully",
    });
  } catch {
    res
      .status(500)
      .json({ success: false, message: "Failed to delete donation request" });
  }
};


export const getDonationRequestById = async (
  req: Request,
  res: Response,
): Promise<void> => {
  try {
    const id = getParamId(req.params.id);
    if (!id) {
      res.status(400).json({ success: false, message: "Invalid request id" });
      return;
    }

    if (mongoose.connection.readyState !== 1) {
      await connectDB();
    }
    const donationsCollection = getDonationsCollection();

    const doc = await donationsCollection.findOne(buildIdFilter(id));
    if (!doc) {
      res
        .status(404)
        .json({ success: false, message: "Donation request not found" });
      return;
    }

    res.status(200).json({
      success: true,
      data: {
        _id: String(doc._id),
        recipientName: doc.recipientName ?? "Unknown Recipient",
        recipientDistrict: doc.recipientDistrict ?? doc.district ?? "",
        recipientUpazila: doc.recipientUpazila ?? doc.upazila ?? "",
        hospitalName: doc.hospitalName ?? "",
        fullAddress: doc.fullAddress ?? "",
        bloodGroup: doc.bloodGroup ?? "",
        donationDate: doc.donationDate ?? "",
        donationTime: doc.donationTime ?? "",
        requestMessage: doc.requestMessage ?? "",
        status: normalizeStatus(doc.status),
        requesterName: doc.requesterName ?? doc.donorName ?? "",
        requesterEmail: doc.requesterEmail ?? doc.donorEmail ?? "",
        donorInfo: doc.donorInfo ?? null,
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to fetch donation request",
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
};

export const respondToDonationRequest = async (
  req: Request,
  res: Response,
): Promise<void> => {
  try {
    const id = getParamId(req.params.id);
    if (!id) {
      res.status(400).json({ success: false, message: "Invalid request id" });
      return;
    }

    const authUser = res.locals.authUser;
    if (!authUser) {
      res.status(401).json({ success: false, message: "Authentication required" });
      return;
    }
    if (authUser.role !== "donor") {
      res.status(403).json({
        success: false,
        message: "Only donors can respond to donation requests",
      });
      return;
    }

    const donorEmail = authUser.email;
    const donorName = authUser.name?.trim() || "Donor";

    if (!donorEmail) {
      res.status(400).json({ success: false, message: "Donor email is required" });
      return;
    }

    if (mongoose.connection.readyState !== 1) {
      await connectDB();
    }
    const donationsCollection = getDonationsCollection();

    const existing = await donationsCollection.findOne(buildIdFilter(id));
    if (!existing) {
      res.status(404).json({ success: false, message: "Donation request not found" });
      return;
    }

    const requesterEmail = String(
      existing.requesterEmail || existing.donorEmail || "",
    )
      .trim()
      .toLowerCase();

    if (requesterEmail && requesterEmail === donorEmail) {
      res.status(403).json({
        success: false,
        message: "You cannot respond to your own donation request",
      });
      return;
    }

    const updated = await donationsCollection.findOneAndUpdate(
      {
        ...buildIdFilter(id),
        status: "pending",
      },
      {
        $set: {
          status: "inprogress" as DonationStatus,
          donorInfo: {
            name: donorName,
            email: donorEmail,
          },
          updatedAt: new Date(),
        },
      },
      { returnDocument: "after" },
    );

    if (!updated) {
      res.status(409).json({
        success: false,
        message: "This request is no longer pending",
      });
      return;
    }

    res.status(200).json({
      success: true,
      message: "Donation request is now in progress",
      data: {
        ...updated,
        _id: String((updated as { _id?: unknown })._id ?? id),
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to respond to donation request",
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
};