import { PrismaClient } from "@prisma/client";
import { env } from "@/lib/env";

const globalDb = globalThis as typeof globalThis & { prisma?: PrismaClient };

export function db() {
  const url = env().DATABASE_URL;
  return globalDb.prisma ??= new PrismaClient({ datasourceUrl: url });
}
