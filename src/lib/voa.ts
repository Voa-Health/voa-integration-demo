/**
 * Everything the EHR's server needs to talk to Voa. The partner client id and secret are issued by Voa and only ever
 * read on the server.
 */

export const VOA_API_URL = process.env.VOA_API_URL || "https://api.voa.health";

const GRANT_TYPE_TOKEN_EXCHANGE = "urn:ietf:params:oauth:grant-type:token-exchange";
const TOKEN_TYPE_DOCTOR_ID = "urn:voa:params:oauth:token-type:doctor-id";
const TOKEN_TYPE_PLUGIN_TICKET = "urn:voa:params:oauth:token-type:plugin-ticket";

export interface PartnerTicketResponse {
  access_token: string;
  issued_token_type: string;
  token_type: string;
  expires_in: number;
  authorized: boolean;
}

export class VoaError extends Error {
  constructor(
    readonly status: number,
    readonly error: string,
  ) {
    super(`Voa respondeu ${status} ${error}`);
  }
}

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Defina ${name} no .env.local (veja .env.example).`);
  return value;
}

/** RFC 6749 §2.3.1: the confidential client authenticates with HTTP Basic, id and secret form-encoded first. */
function basicAuthorization(): string {
  const encode = (value: string) => encodeURIComponent(value).replace(/%20/g, "+");
  return `Basic ${Buffer.from(`${encode(required("VOA_CLIENT_ID"))}:${encode(required("VOA_CLIENT_SECRET"))}`).toString("base64")}`;
}

/**
 * Exchanges the partner's own doctor id for a single-use, short-lived plugin ticket (5 min).
 * Only ever call this for the doctor authenticated in the EHR's own session.
 */
export async function issuePluginTicket(doctorId: string): Promise<PartnerTicketResponse> {
  const response = await fetch(new URL("/oauth/token", VOA_API_URL), {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Accept: "application/json",
      Authorization: basicAuthorization(),
    },
    body: new URLSearchParams({
      grant_type: GRANT_TYPE_TOKEN_EXCHANGE,
      subject_token: doctorId,
      subject_token_type: TOKEN_TYPE_DOCTOR_ID,
      requested_token_type: TOKEN_TYPE_PLUGIN_TICKET,
    }),
    cache: "no-store",
  });
  const body = (await response.json().catch(() => ({}))) as Record<string, unknown>;
  if (!response.ok) throw new VoaError(response.status, String(body.error ?? "unknown_error"));
  return body as unknown as PartnerTicketResponse;
}
