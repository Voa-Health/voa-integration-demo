import { randomUUID } from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { DOCTOR_COOKIE, setDoctorCookie, verifyDoctorId } from "@/lib/doctor";
import { VoaError, issuePluginTicket } from "@/lib/voa";

const NO_STORE = { "Cache-Control": "no-store" };

export async function POST(): Promise<NextResponse> {
  const cookieStore = await cookies();
  const doctorId = verifyDoctorId(cookieStore.get(DOCTOR_COOKIE)?.value) ?? `demo-doctor-${randomUUID()}`;

  try {
    const ticket = await issuePluginTicket(doctorId);
    const response = NextResponse.json(
      { ticket: ticket.access_token, authorized: ticket.authorized, doctorId },
      { headers: NO_STORE },
    );
    setDoctorCookie(response, doctorId);
    return response;
  } catch (error) {
    if (error instanceof VoaError) {
      return NextResponse.json({ error: error.error }, { status: 502, headers: NO_STORE });
    }
    throw error;
  }
}
