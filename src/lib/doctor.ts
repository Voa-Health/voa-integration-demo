import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import type { NextResponse } from "next/server";

/** The demo's logged-in doctor: in a real EHR this is the session's user id. */
export const DOCTOR_COOKIE = "demo_doctor_id";
const COOKIE_MAX_AGE = 60 * 60 * 24 * 30;

function signingKey(): Buffer {
  const secret = process.env.VOA_CLIENT_SECRET;
  if (!secret) throw new Error("Defina VOA_CLIENT_SECRET no .env.local (veja .env.example).");
  return createHash("sha256").update(`voa-demo-doctor-cookie:${secret}`).digest();
}

function signDoctorId(doctorId: string): string {
  const sig = createHmac("sha256", signingKey()).update(doctorId).digest("base64url");
  return `${doctorId}.${sig}`;
}

/** The doctorId of a cookie this server signed; `null` for a missing or tampered one. */
export function verifyDoctorId(value: string | undefined): string | null {
  if (!value) return null;
  const dot = value.lastIndexOf(".");
  if (dot <= 0) return null;
  const doctorId = value.slice(0, dot);
  const expected = signDoctorId(doctorId);
  const actualBuf = Buffer.from(value, "utf8");
  const expectedBuf = Buffer.from(expected, "utf8");
  if (actualBuf.length !== expectedBuf.length || !timingSafeEqual(actualBuf, expectedBuf)) return null;
  return doctorId;
}

export function setDoctorCookie(response: NextResponse, doctorId: string): void {
  response.cookies.set(DOCTOR_COOKIE, signDoctorId(doctorId), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: COOKIE_MAX_AGE,
  });
}
