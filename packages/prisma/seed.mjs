/**
 * Copyright 2024 bludnic
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 *
 * Repository URL: https://github.com/bludnic/opentrader
 */
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const email = process.env.ADMIN_EMAIL || "admin@local";
  const displayName = process.env.ADMIN_DISPLAY_NAME || "Administrator";

  await prisma.user.upsert({
    where: {
      id: 1,
    },
    update: {},
    create: {
      email,
      displayName,
      role: "Admin",
    },
  });
  console.log("Database user initialization complete.");
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (e) => {
    console.error("Database seed failed.");
    console.error(e instanceof Error ? e.message : "Unknown error");
    await prisma.$disconnect();
    process.exit(1);
  });
