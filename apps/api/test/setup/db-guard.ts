// Refuses to let tests touch any database except the Neon `test` branch (or CI's local Postgres).
// Tests empty every table, so pointing them at the dev or production branch would destroy data.

export type GuardInput = {
  databaseUrl: string | undefined;
  directUrl: string | undefined;
  neonTestEndpoint: string | undefined; // e.g. "ep-cool-river-123456", from .env.test
  devDatabaseUrl: string | undefined; // DATABASE_URL from .env, if that file exists
  ciDatabaseFlag: string | undefined; // READBACK_CI_DATABASE
};

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1"]);

export function assertTestDatabase(input: GuardInput): void {
  const pooledHost = hostOf("DATABASE_URL", input.databaseUrl);
  const directHost = hostOf("DIRECT_URL", input.directUrl);

  if (input.ciDatabaseFlag === "1") {
    if (!LOCAL_HOSTS.has(pooledHost) || !LOCAL_HOSTS.has(directHost)) {
      refuse("READBACK_CI_DATABASE=1 only allows a localhost database");
    }
    return;
  }

  const endpoint = input.neonTestEndpoint;
  if (!endpoint || !/^ep-[a-z0-9-]+$/.test(endpoint)) {
    refuse("NEON_TEST_ENDPOINT must be set in .env.test to the test branch endpoint id (ep-...)");
  }
  if (!pooledHost.startsWith(`${endpoint}-pooler.`) || !pooledHost.endsWith(".neon.tech")) {
    refuse(`DATABASE_URL must be the pooled URL of the test branch (${endpoint}-pooler...)`);
  }
  if (!directHost.startsWith(`${endpoint}.`) || !directHost.endsWith(".neon.tech")) {
    refuse(`DIRECT_URL must be the direct URL of the test branch (${endpoint}...)`);
  }
  if (input.devDatabaseUrl && hostOf(".env DATABASE_URL", input.devDatabaseUrl) === pooledHost) {
    refuse("the test database is the same as the dev database in .env");
  }
}

function hostOf(name: string, url: string | undefined): string {
  if (!url) refuse(`${name} is not set`);
  try {
    return new URL(url).hostname;
  } catch {
    refuse(`${name} is not a valid URL`);
  }
}

function refuse(reason: string): never {
  throw new Error(`Refusing to run tests: ${reason}.`);
}
