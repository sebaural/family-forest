"use server";

import { Prisma } from "@prisma/client";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { addDays, FREE_TERM_DAYS } from "@/lib/account-lifecycle";
import { db } from "@/lib/db";
import { sendWelcomeEmail } from "@/lib/email";
import { joinName } from "@/lib/person-name";

export type SignUpResult = { success: true } | { error: string };

const signUpSchema = z.object({
  firstName: z.string().trim().min(1, "First name is required.").max(100, "First name is too long."),
  middleName: z.string().trim().max(100, "Middle name is too long."),
  lastName: z.string().trim().min(1, "Last name is required.").max(100, "Last name is too long."),
  email: z.string().trim().toLowerCase().email("Enter a valid email address."),
  password: z.string().min(8, "Password must be at least 8 characters."),
});

const DUPLICATE_EMAIL_ERROR = "An account with this email already exists.";

export async function signUp(
  _prevState: SignUpResult | null,
  formData: FormData,
): Promise<SignUpResult> {
  const parsed = signUpSchema.safeParse({
    firstName: formData.get("firstName"),
    middleName: formData.get("middleName") ?? "",
    lastName: formData.get("lastName"),
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }

  const { firstName, lastName, email, password } = parsed.data;
  const middleName = parsed.data.middleName || null;
  const name = joinName({ firstName, middleName, lastName });

  const existing = await db.user.findUnique({ where: { email }, select: { id: true } });
  if (existing) return { error: DUPLICATE_EMAIL_ERROR };

  const passwordHash = await bcrypt.hash(password, 12);

  try {
    await db.user.create({
      data: {
        name,
        firstName,
        middleName,
        lastName,
        email,
        password: passwordHash,
        subscription: { create: { plan: "FREE", freeUntil: addDays(new Date(), FREE_TERM_DAYS) } },
      },
      select: { id: true },
    });
  } catch (error) {
    // Unique constraint race: another request registered the same email.
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return { error: DUPLICATE_EMAIL_ERROR };
    }
    throw error;
  }

  // Best effort: never fails the sign-up.
  await sendWelcomeEmail({ to: email, name });

  return { success: true };
}
