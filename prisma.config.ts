import { defineConfig } from "prisma/config";
import { existsSync } from "node:fs";

if (existsSync(".env")) process.loadEnvFile(".env");

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { seed: "node --env-file-if-exists=.env --import tsx prisma/seed.ts" },
});
