"use server";

import { prisma } from "@/lib/prisma";
import { hashPassword, verifyPassword } from "@/lib/password";
import { allowRequest } from "@/lib/runtime-store";
import crypto from "crypto";
import { z } from "zod";
import { auth } from "@/auth";
import { revalidatePath } from "next/cache";

// ─── User Actions ─────────────────────────────────────────────────────────────

const personName = z.string().trim().min(1, "Name is required").max(100);
const emailAddress = z.string().trim().toLowerCase().email().max(254);
const passwordSchema = z.string()
  .min(8, "Password must be at least 8 characters long")
  .regex(/[A-Z]/, "Password must contain at least one uppercase letter")
  .regex(/[0-9]/, "Password must contain at least one number")
  .refine(value => Buffer.byteLength(value) <= 72, "Password must be at most 72 bytes");

const registerUserSchema = z.object({
  firstName: personName,
  lastName: personName,
  email: emailAddress,
  password: passwordSchema,
  confirmPassword: z.string().min(1, "Confirm password is required"),
});

const profileSchema = z.strictObject({
  firstName: personName,
  lastName: personName,
  imageUrl: z.string().max(4096).refine(value =>
    !value || /^https?:\/\//i.test(value) && URL.canParse(value) ||
    /^\/uploads\/[a-zA-Z0-9_.\/-]+$/.test(value), "Invalid profile image URL").optional(),
});

const changeSchema = z.strictObject({
  currentPassword: z.string().optional(),
  newPassword: passwordSchema,
  confirmPassword: z.string(),
});

function signupToken(email: string, code: string) {
  const key = process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET;
  if (!key) throw Error("Missing authentication secret");
  return crypto.createHmac("sha256", key).update("signup:" + email + ":" + code).digest("hex");
}

export async function requestSignupCode(data: z.infer<typeof registerUserSchema>) {
  const validation = registerUserSchema.safeParse(data);
  if (!validation.success) return { error: validation.error.issues[0].message };
  const { email, password, confirmPassword } = validation.data;
  if (password !== confirmPassword) return { error: "Passwords do not match." };
  if (!await allowRequest("signup-mail", email, 3, 900)) return { error: "Please wait 15 minutes before requesting another code." };
  if (await prisma.user.findUnique({where:{email},select:{id:true}})) {
    return { error: "An account already uses this email. Sign in or reset your password." };
  }
  const code = crypto.randomInt(100_000_000).toString().padStart(8, "0");
  const identifier = "signup:" + email;
  const token = signupToken(email, code);
  await prisma.verificationToken.deleteMany({where:{identifier:{startsWith:"signup:"},expires:{lte:new Date()}}});
  const expires = new Date(Date.now()+600_000);
  await prisma.verificationToken.create({data:{identifier,token,expires}});
  const sent = await deliverAccountEmail(email, "Verify your Threadline email",
    `<p>Enter this code on the Threadline signup page within 10 minutes.</p>
     <p style="font-size:28px;letter-spacing:4px"><strong>${code}</strong></p>
     <p>Never share this code. If you did not start signup, ignore this email.</p>`);
  if (!sent) {
    await prisma.verificationToken.deleteMany({where:{identifier,token}});
    return { error: "We couldn't send your code. Check the address or try again later." };
  }
  await prisma.verificationToken.deleteMany({where:{identifier,expires:{lt:expires}}});
  return { success: true };
}

const verifiedSignup = registerUserSchema.extend({code:z.string().trim().regex(/^\d{8}$/, "Enter the 8-digit code.")});
export async function registerUser(data: z.infer<typeof verifiedSignup>) {
  const validation = verifiedSignup.safeParse(data);
  if (!validation.success) {
    return { error: validation.error.issues[0].message };
  }

  const { firstName, lastName, email, password, confirmPassword } = validation.data;

  if (password !== confirmPassword) {
    return { error: "Passwords do not match." };
  }

  const normalizedEmail = email.toLowerCase().trim();
  if (!await allowRequest("register", normalizedEmail, 5, 900)) return { error: "Please try again in 15 minutes." };

  const identifier = "signup:" + normalizedEmail;
  const token = signupToken(normalizedEmail, validation.data.code);
  const invalid = {error:"This code is incorrect or expired. Check your latest email or request another code."};
  if (!await prisma.verificationToken.findUnique({where:{token,identifier,expires:{gt:new Date()}}})) return invalid;
  const hashedPassword = await hashPassword(password);
  try {
    return await prisma.$transaction(async tx => {
      const now = new Date();
      const claimed = await tx.verificationToken.deleteMany({where:{identifier,token,expires:{gt:now}}});
      if (claimed.count !== 1) return invalid;
      await tx.user.create({data:{email:normalizedEmail,firstName,lastName,password:hashedPassword,emailVerified:now}});
      await tx.verificationToken.deleteMany({where:{identifier}});
      return { success: true };
    });
  } catch {
    return { error: "Failed to create account. Please try again." };
  }
}

export async function updateUserProfile(data: z.infer<typeof profileSchema>) {
  const userId = (await auth())?.user?.id;
  if (!userId) return { error: "Unauthorized" };
  const parsed = profileSchema.safeParse(data);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  try {
    const { firstName, lastName, imageUrl } = parsed.data;
    await prisma.user.update({
      where: { id: userId, deletedAt: null },
      data: { firstName, lastName, imageUrl: imageUrl === "" ? null : imageUrl },
    });

    revalidatePath("/", "layout");

    return { success: true };
  } catch (error) {
    console.error("Update User Profile Error:", error);
    return { error: "Failed to update profile." };
  }
}

export async function changePassword(data: z.infer<typeof changeSchema>) {
  const userId = (await auth())?.user?.id;
  if (!userId) return { error: "Unauthorized" };
  if (!await allowRequest("password", userId, 6, 300)) return { error: "Please try again in 5 minutes." };
  const parsed = changeSchema.safeParse(data);
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const user = await prisma.user.findUnique({
    where: { id: userId, deletedAt: null },
    select: { id: true, password: true },
  });

  if (!user) {
    return { error: "User not found." };
  }

  if (data.newPassword !== data.confirmPassword) {
    return { error: "Passwords do not match." };
  }

  // If user has existing password, verify current password
  if (user.password) {
    if (!data.currentPassword) {
      return { error: "Current password is required." };
    }
    const isValid = await verifyPassword(data.currentPassword, user.password);
    if (!isValid) {
      return { error: "Incorrect current password." };
    }
  }

  const password = await hashPassword(data.newPassword);
  const updated = await prisma.$transaction(async tx => {
    const result = await tx.user.updateMany({
      where: { id: user.id, password: user.password, deletedAt: null },
      data: { password },
    });
    if (result.count !== 1) return false;
    await tx.passwordResetToken.updateMany({
      where: { userId, usedAt: null }, data: { usedAt: new Date() },
    });
    return true;
  });
  return updated ? { success: true } : { error: "Account changed. Please try again." };
}

export async function sendPasswordReset(input: { email: string }): Promise<{ success: boolean; error?: string }> {
  const parsed = z.object({ email: emailAddress }).safeParse(input);
  if (!parsed.success) return { success: false, error: "Invalid email address." };
  const normalizedEmail = parsed.data.email;
  if (!await allowRequest("recovery", normalizedEmail, 3, 900)) return { success: true };

  const user = await prisma.user.findUnique({
    where: { email: normalizedEmail, deletedAt: null },
    select: { id: true },
  });

  if (!user) {
    // Return success to avoid email enumeration
    return { success: true };
  }

  const rawToken = crypto.randomBytes(32).toString("hex");
  const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");
  const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

  await prisma.passwordResetToken.create({
    data: {
      userId: user.id,
      tokenHash,
      expiresAt,
    },
  });

  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  const resetUrl = `${baseUrl}/reset-password?token=${rawToken}`;

  const sent = await deliverAccountEmail(normalizedEmail, "Reset your Threadline password",
    `<p>Use this link within one hour to <a href="${resetUrl}">reset your Threadline password</a>.</p><p>If you did not request this, ignore this email.</p>`);
  if (!sent) console.error("Password reset email could not be sent.");
  return { success: true };
}

async function deliverAccountEmail(normalizedEmail: string, subject: string, html: string) {
  let sent = false;

  // Option 1: Resend API Key
  if (process.env.RESEND_API_KEY) {
    try {
      const { Resend } = await import("resend");
      const resend = new Resend(process.env.RESEND_API_KEY);
      const fromAddress = process.env.RESEND_FROM_EMAIL
        ? `${process.env.RESEND_FROM_NAME || "Threadline"} <${process.env.RESEND_FROM_EMAIL}>`
        : "onboarding@resend.dev";

      const { error: resendErr } = await resend.emails.send({
        from: fromAddress,
        to: normalizedEmail,
        subject, html,
      });

      sent = !resendErr;
    } catch {
      console.error("Account email delivery failed via Resend.");
    }
  }

  // Option 2: SMTP / Nodemailer
  if (!sent && process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASSWORD) {
    try {
      const nodemailer = await import("nodemailer");
      const transporter = nodemailer.createTransport({
        connectionTimeout: 5000, greetingTimeout: 5000, socketTimeout: 15000,
          host: process.env.SMTP_HOST,
        port: Number(process.env.SMTP_PORT) || 587,
        secure: Number(process.env.SMTP_PORT) === 465,
        auth: {
          user: process.env.SMTP_USER,
          pass: process.env.SMTP_PASSWORD,
        },
      });

      await transporter.sendMail({
        from: process.env.SMTP_FROM || `Threadline <${process.env.SMTP_USER}>`,
        to: normalizedEmail,
        subject, html,
      });
      sent = true;
    } catch {
      console.error("Account email delivery failed via SMTP.");
    }
  }

  return sent;
}

export async function resetPassword(data: { token: string; newPassword: string }): Promise<{ success?: boolean; error?: string }> {
  const parsed = z.strictObject({
    token: z.string().regex(/^[a-f0-9]{64}$/, "Invalid reset link."),
    newPassword: passwordSchema,
  }).safeParse(data);
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const tokenHash = crypto.createHash("sha256").update(parsed.data.token).digest("hex");
  const record = await prisma.passwordResetToken.findUnique({
    where: { tokenHash, usedAt: null, expiresAt: { gt: new Date() } },
    select: { userId: true },
  });
  const invalid = { error: "This password reset link is invalid or has expired." };
  if (!record) return invalid;

  const password = await hashPassword(parsed.data.newPassword);
  return prisma.$transaction(async tx => {
    const now = new Date();
    const claimed = await tx.passwordResetToken.updateMany({
      where: { tokenHash, userId: record.userId, usedAt: null, expiresAt: { gt: now } },
      data: { usedAt: now },
    });
    if (claimed.count !== 1) return invalid;
    await tx.user.update({ where: { id: record.userId, deletedAt: null }, data: { password } });
    await tx.passwordResetToken.updateMany({
      where: { userId: record.userId, usedAt: null }, data: { usedAt: now },
    });
    return { success: true };
  });
}
