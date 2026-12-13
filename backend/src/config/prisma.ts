import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client.js";

let client: PrismaClient | undefined;

// Created on first use so importing the app never constructs a client (and
// tests can import it without a database).
export function getPrisma(): PrismaClient {
  if (!client) {
    const connectionString = process.env.DATABASE_URL;

    if (!connectionString) {
      throw new Error("DATABASE_URL is not set");
    }

    client = new PrismaClient({
      adapter: new PrismaPg({ connectionString }),
    });
  }

  return client;
}
