import { z } from "zod";

export const loginSchema = z.object({
  email: z.string().email("Enter a valid email"),
  password: z.string().min(8, "Password must be at least 8 characters"),
});
export type LoginValues = z.infer<typeof loginSchema>;

export const signupSchema = z
  .object({
    email: z.string().email("Enter a valid email"),
    password: z
      .string()
      .min(8, "At least 8 characters")
      .regex(/[a-z]/, "Needs a lowercase letter")
      .regex(/[A-Z]/, "Needs an uppercase letter")
      .regex(/[0-9]/, "Needs a number"),
    confirmPassword: z.string(),
  })
  .refine((v) => v.password === v.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });
export type SignupValues = z.infer<typeof signupSchema>;

export const confirmSchema = z.object({
  code: z.string().min(4, "Enter the 6-digit code"),
});
export type ConfirmValues = z.infer<typeof confirmSchema>;

export const addressSchema = z.object({
  full_name: z.string().min(1, "Required").max(120),
  phone: z
    .string()
    .min(6, "Enter a valid phone")
    .regex(/^[0-9+\-\s]+$/, "Digits only"),
  line1: z.string().min(1, "Required").max(200),
  line2: z.string().max(200).optional().or(z.literal("")),
  city: z.string().min(1, "Required").max(80),
  state: z.string().min(1, "Required").max(80),
  pincode: z
    .string()
    .min(4, "Enter a valid pincode")
    .regex(/^[0-9]+$/, "Digits only"),
});
export type AddressValues = z.infer<typeof addressSchema>;

export const productSchema = z.object({
  name: z.string().min(1, "Required").max(200),
  description: z.string().min(1, "Required").max(4000),
  category: z.string().min(1, "Required").max(80),
  price: z.coerce.number().int().min(0, "Must be ≥ 0"),
  stock: z.coerce.number().int().min(0, "Must be ≥ 0"),
  rating: z.coerce.number().min(0).max(5).default(0),
  images: z.string().optional(), // comma-separated URLs in the admin form
});
export type ProductValues = z.infer<typeof productSchema>;
