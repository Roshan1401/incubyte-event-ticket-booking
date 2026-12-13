export function isUniqueConstraintError(error: unknown): boolean {
  return hasPrismaCode(error, "P2002");
}

export function isRecordNotFoundError(error: unknown): boolean {
  return hasPrismaCode(error, "P2025");
}

export function isForeignKeyConstraintError(error: unknown): boolean {
  return hasPrismaCode(error, "P2003");
}

export function isInvalidIdError(error: unknown): boolean {
  return hasPrismaCode(error, "P2023");
}

function hasPrismaCode(error: unknown, code: string): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: unknown }).code === code
  );
}
