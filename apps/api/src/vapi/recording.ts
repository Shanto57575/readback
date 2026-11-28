import { VAPI_API_URL, type VapiFetch } from "./vapi-api.js";

// Vapi stores recordings in a private bucket: the URLs in the end-of-call report answer
// "Authorization" to a browser. GET /call/:id/mono-recording (with the private key) redirects to
// a presigned URL that works for 30 minutes, so the dashboard asks for a fresh one each time.
export type RecordingLink = (providerCallId: string) => Promise<string | null>;

export function vapiRecordingLink(privateKey: string, fetchImpl: VapiFetch = fetch): RecordingLink {
  return async (providerCallId) => {
    const res = await fetchImpl(`${VAPI_API_URL}/call/${encodeURIComponent(providerCallId)}/mono-recording`, {
      headers: { Authorization: `Bearer ${privateKey}` },
      redirect: "manual",
    });
    if (res.status === 404) return null;
    const location = res.headers.get("location");
    if (res.status !== 302 || !location?.startsWith("https://")) {
      throw new Error(`Vapi recording link failed with status ${res.status}`);
    }
    return location;
  };
}
