import { Request, Response, NextFunction } from "express";
import { createClerkClient, verifyToken } from "@clerk/backend";

const CLERK_SECRET_KEY = process.env.CLERK_SECRET_KEY;

export const clerkClient = createClerkClient({ secretKey: CLERK_SECRET_KEY });

export interface AuthenticatedRequest extends Request {
  userId?: string;
}

export async function verifyClerkSession(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) {
  try {
    let token = "";

    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith("Bearer ")) {
      token = authHeader.substring(7).trim();
    }

    if (!token && req.headers.cookie) {
      const match = req.headers.cookie.match(/__session=([^;]+)/);
      if (match) {
        token = match[1];
      }
    }

    if (!token) {
      return res.status(401).json({
        error: "Unauthorized: Missing authentication token or session cookie.",
      });
    }

    const verifiedToken = await verifyToken(token, {
      secretKey: CLERK_SECRET_KEY,
    });

    if (!verifiedToken || !verifiedToken.sub) {
      return res.status(401).json({
        error: "Unauthorized: Invalid or expired session token.",
      });
    }

    req.userId = verifiedToken.sub;
    next();
  } catch (err) {
    return res.status(401).json({
      error:
        err instanceof Error
          ? `Authentication failed: ${err.message}`
          : "Unauthorized: Could not verify session.",
    });
  }
}
