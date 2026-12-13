import "dotenv/config";
import { PrismaClient } from "../src/generated/prisma/client.js";
import { PrismaPg } from "@prisma/adapter-pg";
import { hash } from "bcryptjs";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error("DATABASE_URL is not set");
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString }),
});

// Deterministic, future development events. eventCode is unique, so re-running
// this script never creates duplicate events (upsert below).
const EVENTS = [
  {
    eventCode: "EVT-2027-MUSIC-01",
    name: "City Symphony Orchestra",
    venue: "Grand Concert Hall",
    category: "Music",
    startsAt: new Date("2027-02-20T19:30:00.000Z"),
    ticketPrice: "800.00",
    availableSeats: 150,
  },
  {
    eventCode: "EVT-2027-THEATER-02",
    name: "Shakespeare in the Park",
    venue: "Open Air Theater",
    category: "Theater",
    startsAt: new Date("2027-03-10T18:00:00.000Z"),
    ticketPrice: "450.00",
    availableSeats: 200,
  },
  {
    eventCode: "EVT-2027-CONFERENCE-03",
    name: "Tech Future Conference",
    venue: "Convention Center",
    category: "Conference",
    startsAt: new Date("2027-04-05T09:00:00.000Z"),
    ticketPrice: "1200.00",
    availableSeats: 300,
  },
  {
    eventCode: "EVT-2027-SPORTS-04",
    name: "Marathon Expo",
    venue: "City Stadium",
    category: "Sports",
    startsAt: new Date("2027-05-12T07:00:00.000Z"),
    ticketPrice: "300.00",
    availableSeats: 500,
  },
  {
    eventCode: "EVT-2027-COMEDY-05",
    name: "Stand-Up Comedy Night",
    venue: "Laugh Club",
    category: "Comedy",
    startsAt: new Date("2027-06-18T20:00:00.000Z"),
    ticketPrice: "600.00",
    availableSeats: 100,
  },
];

async function main() {
  // Validate credentials up front so a misconfigured run never leaves partial data.
  const adminEmail = process.env.ADMIN_EMAIL;
  const adminPassword = process.env.ADMIN_PASSWORD;

  if (!adminEmail || !adminPassword) {
    throw new Error(
      "ADMIN_EMAIL and ADMIN_PASSWORD environment variables are required to seed",
    );
  }

  // Idempotent events: the unique eventCode constraint makes upsert safe to run
  // repeatedly without duplicating events.
  let eventsCreated = 0;
  for (const event of EVENTS) {
    await prisma.event.upsert({
      where: { eventCode: event.eventCode },
      update: event,
      create: event,
    });
    eventsCreated += 1;
  }

  // Development admin. Credentials are read exclusively from environment
  // variables - never hardcoded, never printed.
  // We never overwrite an existing user: only create the admin if the email is
  // not already taken. Running the script repeatedly is safe and idempotent.
  const existingAdmin = await prisma.user.findUnique({
    where: { email: adminEmail },
    select: { id: true },
  });

  if (existingAdmin) {
    // Leave any existing user untouched - never change role or password.
    console.log(
      `Seed complete: ${eventsCreated} events ensured; development admin already exists.`,
    );
    return;
  }

  const passwordHash = await hash(adminPassword, 10);

  await prisma.user.create({
    data: {
      email: adminEmail,
      name: "Development Admin",
      passwordHash,
      role: "ADMIN",
    },
  });

  // No credentials are logged.
  console.log(
    `Seed complete: ${eventsCreated} events ensured, development admin role ensured.`,
  );
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error) => {
    console.error("Seed failed:", error.message);
    await prisma.$disconnect();
    process.exit(1);
  });
