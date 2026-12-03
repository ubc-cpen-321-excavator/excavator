import 'dotenv/config';

const rawPort = process.env.PORT;
const port =
  rawPort === undefined || rawPort === ''
    ? 3000
    : Number.parseInt(rawPort, 10);

if (Number.isNaN(port) || port < 1 || port > 65535) {
  throw new Error(`Invalid PORT: ${rawPort}`);
}

/** @returns the value as a whole number above 0, or `undefined` if it is missing or isn't one. */
function positiveInt(raw: string | undefined): number | undefined {
  const value = Number(raw);
  return raw !== undefined && raw !== '' && Number.isInteger(value) && value > 0 ? value : undefined;
}

export const env = {
  port,
  mongodb_uri: process.env.MONGODB_URI ?? 'mongodb://localhost:27017/cpen321',
  // Signs login tokens. Login fails (500) if it is missing or empty, rather than signing with an empty secret.
  jwt_secret: process.env.JWT_SECRET,
  // Empty when missing, so Google rejects every login instead of skipping the audience check.
  google_client_id: process.env.GOOGLE_CLIENT_ID ?? '',
  google_client_secret: process.env.GOOGLE_CLIENT_SECRET ?? '',
  // Google API key with Places API (New) enabled. Without it, the Places client falls back to Application Default Credentials.
  google_api_key: process.env.GOOGLE_API_KEY,
  // How often raters' credibility is recomputed and every rated Gem rescored (domain/credibility.ts); 1 hour by default.
  credibility_interval_ms: positiveInt(process.env.CREDIBILITY_INTERVAL_MS) ?? 60 * 60 * 1000,
} as const;
