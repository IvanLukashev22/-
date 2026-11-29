/**
 * Runs prisma seed only when the database has no users and bootstrap
 * credentials are provided via environment variables.
 */
import { PrismaClient } from "@prisma/client";
import { spawn } from "node:child_process";
import path from "node:path";

const prisma = new PrismaClient();

async function main() {
  const email = process.env.AUTH_DEMO_EMAIL?.trim();
  const password = process.env.AUTH_DEMO_PASSWORD?.trim();
  if (!email || !password) {
    console.log("seed-if-empty: skip (AUTH_DEMO_EMAIL / AUTH_DEMO_PASSWORD not set)");
    return;
  }

  const count = await prisma.user.count();
  if (count > 0) {
    console.log("seed-if-empty: skip (users already exist)");
    return;
  }

  console.log("seed-if-empty: seeding demo data…");
  const seedPath = path.join(process.cwd(), "prisma", "seed.ts");
  await new Promise<void>((resolve, reject) => {
    const child = spawn("npx", ["tsx", seedPath], {
      stdio: "inherit",
      env: process.env,
      shell: process.platform === "win32",
    });
    child.on("exit", (code) => {
      if (code === 0) resolve();
      else reject(new Error(`seed exited with code ${code}`));
    });
  });
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
