import { AppError } from "../errors/app-error.js";

// Express types route parameters as string | string[]; a single route segment
// is always a string at runtime, but this keeps the controllers type-safe.
export function requireParam(
  value: string | string[] | undefined,
  name: string,
): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new AppError(400, `Missing ${name}`);
  }

  return value;
}
