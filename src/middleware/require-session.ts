import type { RequestHandler } from "express";
import { env } from "../config/env";

export type AuthenticatedUser = {
  id: string;
  email: string;
  name?: string;
  role: string;
};

declare global {
  namespace Express {
    interface Locals {
      authUser?: AuthenticatedUser;
    }
  }
}

export const requireSession: RequestHandler = (req, res, next) => {
  const headers = new Headers();
  const cookie = req.headers.cookie;
  const authorization = req.headers.authorization;

  if (cookie) headers.set("cookie", cookie);
  if (authorization) headers.set("authorization", authorization);

  console.log(authorization);
  
  void fetch(`${env.clientUrl.replace(/\/$/, "")}/api/auth/get-session`, {
    headers,
    cache: "no-store",
  })
    .then(async (response) => {
      if (!response.ok) {
        next(new Error("Better Auth session verification failed"));
        return;
      }

      const session = (await response.json()) as {
        user?: { id?: string; email?: string; name?: string; role?: string };
      } | null;
      if (!session?.user?.id || !session.user.email) {
        res.status(401).json({ success: false, message: "Authentication required" });
        return;
      }

      res.locals.authUser = {
        id: session.user.id,
        email: session.user.email.trim().toLowerCase(),
        name: session.user.name,
        role: session.user.role || "donor",
      };
      next();
    })
    .catch(next);
};
