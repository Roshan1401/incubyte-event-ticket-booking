export interface RegisterInput {
  name: string;
  email: string;
  password: string;
}

export interface LoginInput {
  email: string;
  password: string;
}

export type ValidationErrors = Record<string, string>;

export type ValidationResult<T> =
  | { success: true; data: T }
  | { success: false; errors: ValidationErrors };

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_NAME_LENGTH = 2;
const MAX_NAME_LENGTH = 100;
const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_LENGTH = 72; // bcrypt only considers the first 72 bytes

export const PASSWORD_POLICY =
  "Password must be 8-72 characters long and include at least one letter and one number";

function asRecord(body: unknown): Record<string, unknown> {
  return typeof body === "object" && body !== null
    ? (body as Record<string, unknown>)
    : {};
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.length > 0;
}

export function validateRegistration(
  body: unknown,
): ValidationResult<RegisterInput> {
  const input = asRecord(body);
  const errors: ValidationErrors = {};

  const name = isNonEmptyString(input.name) ? input.name.trim() : "";
  const email = isNonEmptyString(input.email)
    ? input.email.trim().toLowerCase()
    : "";
  const password = isNonEmptyString(input.password) ? input.password : "";

  if (!name) {
    errors.name = "Name is required";
  } else if (name.length < MIN_NAME_LENGTH || name.length > MAX_NAME_LENGTH) {
    errors.name = `Name must be between ${MIN_NAME_LENGTH} and ${MAX_NAME_LENGTH} characters`;
  }

  if (!email) {
    errors.email = "Email is required";
  } else if (email.length > 254 || !EMAIL_PATTERN.test(email)) {
    errors.email = "Email must be a valid email address";
  }

  if (!password) {
    errors.password = "Password is required";
  } else if (
    password.length < MIN_PASSWORD_LENGTH ||
    password.length > MAX_PASSWORD_LENGTH ||
    !/[A-Za-z]/.test(password) ||
    !/[0-9]/.test(password)
  ) {
    errors.password = PASSWORD_POLICY;
  }

  if (Object.keys(errors).length > 0) {
    return { success: false, errors };
  }

  return { success: true, data: { name, email, password } };
}

export function validateLogin(
  body: unknown,
): ValidationResult<LoginInput> {
  const input = asRecord(body);
  const errors: ValidationErrors = {};

  const email = isNonEmptyString(input.email)
    ? input.email.trim().toLowerCase()
    : "";
  const password = isNonEmptyString(input.password) ? input.password : "";

  if (!email) {
    errors.email = "Email is required";
  } else if (email.length > 254 || !EMAIL_PATTERN.test(email)) {
    errors.email = "Email must be a valid email address";
  }

  if (!password) {
    errors.password = "Password is required";
  }

  if (Object.keys(errors).length > 0) {
    return { success: false, errors };
  }

  return { success: true, data: { email, password } };
}
