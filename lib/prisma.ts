import "dotenv/config";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "@/generated/prisma/client";
import { getDatabaseConfig } from "@/lib/config";

let client: PrismaClient | undefined;

function getClient(): PrismaClient {
  if (!client) {
    const adapter = new PrismaMariaDb({
      ...getDatabaseConfig(),
      connectionLimit: 5,
    });
    client = new PrismaClient({ adapter });
  }
  return client;
}

// Next.js imports route modules during build, before runtime secrets are available.
export const prisma = new Proxy({} as PrismaClient, {
  get(_target, property) {
    const instance = getClient();
    const value = Reflect.get(instance, property, instance);
    return typeof value === "function" ? value.bind(instance) : value;
  },
});
