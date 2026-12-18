import { Request, Response } from "express";
import mongoose from "mongoose";
import Stripe from "stripe";
import { connectDB } from "../../config/db";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY as string);

function getFundingsCollection() {
  const db = mongoose.connection.db;
  if (!db) {
    throw new Error("Database is not connected");
  }
  return db.collection("fundings");
}

// ১. Stripe Checkout Session তৈরি করা
export const createCheckoutSession = async (
  req: Request,
  res: Response,
): Promise<void> => {
  try {
    const { amount, donorName, donorEmail } = req.body as {
      amount?: number;
      donorName?: string;
      donorEmail?: string;
    };

    const numericAmount = Number(amount);
    if (!numericAmount || numericAmount <= 0) {
      res.status(400).json({
        success: false,
        message: "Please enter a valid funding amount",
      });
      return;
    }

    const email = String(donorEmail || "").trim().toLowerCase();
    const name = String(donorName || "Donor").trim();
    const clientUrl = process.env.CLIENT_URL || "http://localhost:3000";

   const session = await stripe.checkout.sessions.create({
      mode: "payment",
      customer_email: email || undefined,
      line_items: [
        {
          price_data: {
            currency: "usd",
            product_data: {
              name: "BloodLink Community Funding",
              description: `Support donation by ${name}`,
            },
            unit_amount: Math.round(numericAmount * 100),
          },
          quantity: 1,
        },
      ],
      metadata: {
        donorName: name,
        donorEmail: email,
        amount: String(numericAmount),
      },
      success_url: `${clientUrl}/funding/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${clientUrl}/funding`,
    });

    res.status(200).json({
      success: true,
      url: session.url,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to create Stripe checkout session",
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
};

// ২. পেমেন্ট সফল হলে ভেরিফাই করে MongoDB-তে সেভ করা
export const verifyFundingPayment = async (
  req: Request,
  res: Response,
): Promise<void> => {
  try {
    const sessionId = String(req.query.session_id || "").trim();
    if (!sessionId) {
      res.status(400).json({
        success: false,
        message: "Session ID is required",
      });
      return;
    }

    if (mongoose.connection.readyState !== 1) {
      await connectDB();
    }
    const fundingsCollection = getFundingsCollection();

    // ডুপ্লিকেট সেভ আটকানোর জন্য আগে চেক
    const existing = await fundingsCollection.findOne({ sessionId });
    if (existing) {
      res.status(200).json({
        success: true,
        message: "Payment already verified",
        data: existing,
      });
      return;
    }

    const session = await stripe.checkout.sessions.retrieve(sessionId);
    if (session.payment_status !== "paid") {
      res.status(400).json({
        success: false,
        message: "Payment has not been completed",
      });
      return;
    }

    const newFunding = {
      sessionId: session.id,
      transactionId:
        typeof session.payment_intent === "string"
          ? session.payment_intent
          : session.id,
      donorName: session.metadata?.donorName || "Donor",
      donorEmail:
        session.metadata?.donorEmail || session.customer_email || "",
      amount: Number(session.metadata?.amount || (session.amount_total || 0) / 100),
      currency: session.currency || "usd",
      status: "paid",
      createdAt: new Date(),
    };

    await fundingsCollection.insertOne(newFunding);

    res.status(200).json({
      success: true,
      message: "Funding payment verified and saved",
      data: newFunding,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to verify funding payment",
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
};

// ৩. সব ফান্ডিং লিস্ট ও মোট ফান্ড দেখা
export const getAllFundings = async (
  _req: Request,
  res: Response,
): Promise<void> => {
  try {
    if (mongoose.connection.readyState !== 1) {
      await connectDB();
    }
    const fundingsCollection = getFundingsCollection();

    const fundings = await fundingsCollection
      .find({})
      .sort({ createdAt: -1 })
      .toArray();

    const totalAmount = fundings.reduce(
      (sum, item) => sum + Number(item.amount || 0),
      0,
    );

    res.status(200).json({
      success: true,
      data: fundings.map((item) => ({
        ...item,
        _id: String(item._id),
      })),
      totalAmount,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to fetch fundings",
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
};