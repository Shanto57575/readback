import { z } from "zod";

// Request bodies for /api/auth/*. Shared so the web forms validate exactly like the API.

export const emailSchema = z.string().trim().toLowerCase().pipe(z.email());

export const passwordSchema = z
  .string()
  .min(8, "must be at least 8 characters")
  .max(128, "must be at most 128 characters");

export const currencySchema = z
  .string()
  .regex(/^[A-Z]{3}$/, "must be a 3-letter ISO 4217 code like BDT");

export const timezoneSchema = z.string().refine(isValidTimeZone, "must be an IANA time zone");

export const registerSchema = z.object({
  restaurantName: z.string().trim().min(1, "is required").max(100),
  email: emailSchema,
  password: passwordSchema,
  currency: currencySchema.default("BDT"),
  timezone: timezoneSchema.default("Asia/Dhaka"),
});

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "is required").max(128),
});

export type RegisterInput = z.input<typeof registerSchema>;
export type LoginInput = z.input<typeof loginSchema>;

// Response of POST /api/auth/register, POST /api/auth/login and GET /api/me.
export type MeResponse = {
  // readOnly: the public demo login. It can review findings but not change the menu or connection.
  user: { id: string; email: string; readOnly: boolean };
  restaurant: { id: string; name: string; currency: string; timezone: string };
};

function isValidTimeZone(timeZone: string): boolean {
  try {
    new Intl.DateTimeFormat("en", { timeZone });
    return true;
  } catch {
    return false;
  }
}
