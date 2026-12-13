import { compare, hash } from "bcryptjs";
import { getPrisma } from "../config/prisma.js";
import { AppError } from "../errors/app-error.js";
import type { UserRole } from "../generated/prisma/enums.js";
import type {
  LoginInput,
  RegisterInput,
} from "../validators/auth.validator.js";

const SALT_ROUNDS = 10;

// Only fields that are safe to send back to a client. passwordHash is never
// selected, so it cannot leak into a response by accident.
const publicUserSelect = {
  id: true,
  name: true,
  email: true,
  role: true,
  createdAt: true,
} as const;

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  createdAt: Date;
}

export async function registerUser(input: RegisterInput): Promise<PublicUser> {
  const prisma = getPrisma();

  const existingUser = await prisma.user.findUnique({
    where: { email: input.email },
    select: { id: true },
  });

  if (existingUser) {
    throw new AppError(409, "An account with this email already exists");
  }

  const passwordHash = await hash(input.password, SALT_ROUNDS);

  try {
    return await prisma.user.create({
      data: {
        name: input.name,
        email: input.email,
        passwordHash,
        // Public registration always creates a regular user. Any role sent by
        // the client is discarded by the validator and overridden here.
        role: "USER",
      },
      select: publicUserSelect,
    });
  } catch (error) {
    // Two registrations can pass the check above at the same time; the unique
    // constraint then rejects the second insert with P2002.
    if (isUniqueConstraintError(error)) {
      throw new AppError(409, "An account with this email already exists");
    }
    throw error;
  }
}

export async function authenticateUser(
  input: LoginInput,
): Promise<PublicUser> {
  const prisma = getPrisma();

  const user = await prisma.user.findUnique({
    where: { email: input.email },
  });

  // Same generic message for unknown email and wrong password so the endpoint
  // cannot be used to discover which accounts exist.
  if (!user) {
    throw new AppError(401, "Invalid email or password");
  }

  const passwordMatches = await compare(input.password, user.passwordHash);

  if (!passwordMatches) {
    throw new AppError(401, "Invalid email or password");
  }

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    createdAt: user.createdAt,
  };
}

function isUniqueConstraintError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: unknown }).code === "P2002"
  );
}
