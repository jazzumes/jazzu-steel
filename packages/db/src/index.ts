import { PrismaClient } from "@prisma/client";

// Re-export the runtime + types together. The runtime `Prisma` namespace
// carries Decimal, sql, etc. — needed by services + the seed script.
export { PrismaClient, Prisma } from "@prisma/client";
export type * from "@prisma/client";

let _client: PrismaClient | undefined;

export function getPrisma(): PrismaClient {
  if (!_client) {
    _client = new PrismaClient();
  }
  return _client;
}
