import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { DOCTOR_COOKIE, verifyDoctorId } from "@/lib/doctor";
import { VoaError, issuePluginTicket } from "@/lib/voa";

const NO_STORE = { "Cache-Control": "no-store" };

/**
 * Whether the demo's doctor has a Voa account linked to the partner. The Voa answers it as `authorized` on every
 * ticket, so this asks for one and keeps it on the server: the unused ticket expires in five minutes.
 */
export async function GET(): Promise<NextResponse> {
  const cookieStore = await cookies();
  const doctorId = verifyDoctorId(cookieStore.get(DOCTOR_COOKIE)?.value);
  if (!doctorId) return NextResponse.json({ connected: false }, { headers: NO_STORE });

  try {
    const { authorized } = await issuePluginTicket(doctorId);
    return NextResponse.json({ connected: authorized }, { headers: NO_STORE });
  } catch (error) {
    if (error instanceof VoaError) {
      return NextResponse.json({ error: error.error }, { status: 502, headers: NO_STORE });
    }
    throw error;
  }
}
