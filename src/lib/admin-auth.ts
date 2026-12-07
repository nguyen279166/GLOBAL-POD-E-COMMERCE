export async function authorizedAdmin(header: string | null) {
  const secret = process.env.ADMIN_SECRET_TOKEN?.trim();
  if (!secret || !header || !/^Basic [A-Za-z0-9+/]+=*$/i.test(header)) return false;
  try {
    const input = new TextDecoder().decode(Uint8Array.from(atob(header.slice(6)), (character) => character.charCodeAt(0)));
    const hash = async (value: string) => new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)));
    const [actual, expected] = await Promise.all([hash(input), hash(`admin:${secret}`)]);
    return actual.reduce((difference, byte, index) => difference | (byte ^ expected[index]), 0) === 0;
  } catch { return false; }
}

export function adminChallenge() {
  return new Response("Authentication required.", { status: 401, headers: { "WWW-Authenticate": 'Basic realm="STACKWEAR Admin", charset="UTF-8"', "Cache-Control": "no-store" } });
}
