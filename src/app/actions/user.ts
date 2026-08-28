"use server";

import { prisma } from "@/lib/prisma";
import bcrypt from "bcryptjs";
import crypto from "crypto";
import { z } from "zod";
import { auth } from "@/auth";
import { revalidatePath } from "next/cache";

// ─── User Actions ─────────────────────────────────────────────────────────────

const registerUserSchema = z.object({
  firstName: z.string().min(1, "First name is required"),
  lastName: z.string().min(1, "Last name is required"),
  email: z.string().email("Invalid email address"),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters long")
    .regex(/[A-Z]/, "Password must contain at least one uppercase letter")
    .regex(/[0-9]/, "Password must contain at least one number"),
  confirmPassword: z.string().min(1, "Confirm password is required"),
});

export async function registerUser(data: z.infer<typeof registerUserSchema>) {
  const validation = registerUserSchema.safeParse(data);
  if (!validation.success) {
    return { error: validation.error.issues[0].message };
  }

  const { firstName, lastName, email, password, confirmPassword } = validation.data;

  if (password !== confirmPassword) {
    return { error: "Passwords do not match." };
  }

  const normalizedEmail = email.toLowerCase().trim();

  // Check existing user
  const existingUser = await prisma.user.findUnique({
    where: { email: normalizedEmail },
  });

  if (existingUser) {
    return { error: "An account with this email address already exists." };
  }

  const hashedPassword = await bcrypt.hash(password, 12);

  try {
    const user = await prisma.user.create({
      data: {
        email: normalizedEmail,
        firstName,
        lastName,
        password: hashedPassword,
      },
    });

    return { success: true, userId: user.id };
  } catch (error: any) {
    console.error("User registration error:", error);
    return { error: "Failed to create account. Please try again." };
  }
}

export async function updateUserProfile(data: {
  firstName: string;
  lastName: string;
  imageUrl?: string;
  userId?: string;
}) {
  try {
    const session = await auth();
    const userId = data.userId || session?.user?.id;

    if (!userId) {
      return { error: "Unauthorized" };
    }

    await prisma.user.update({
      where: { id: userId },
      data: {
        firstName: data.firstName,
        lastName: data.lastName,
        imageUrl: data.imageUrl ?? null,
      },
    });

    revalidatePath("/", "layout");

    return { success: true };
  } catch (error: any) {
    console.error("Update User Profile Error:", error);
    return { error: "Failed to update profile." };
  }
}

export async function changePassword(data: {
  currentPassword?: string;
  newPassword: string;
  confirmPassword?: string;
  userId?: string;
}) {
  const session = await auth();
  const userId = data.userId || session?.user?.id;

  if (!userId) {
    return { error: "Unauthorized" };
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
  });

  if (!user) {
    return { error: "User not found." };
  }

  if (data.confirmPassword && data.newPassword !== data.confirmPassword) {
    return { error: "Passwords do not match." };
  }

  // If user has existing password, verify current password
  if (user.password) {
    if (!data.currentPassword) {
      return { error: "Current password is required." };
    }
    const isValid = await bcrypt.compare(data.currentPassword, user.password);
    if (!isValid) {
      return { error: "Incorrect current password." };
    }
  }

  if (data.newPassword.length < 8) {
    return { error: "New password must be at least 8 characters long." };
  }

  const hashedPassword = await bcrypt.hash(data.newPassword, 12);

  await prisma.user.update({
    where: { id: user.id },
    data: { password: hashedPassword },
  });

  return { success: true };
}

export async function changeUserPassword(data: { currentPassword?: string; newPassword: string; confirmPassword?: string; userId?: string }) {
  return changePassword(data);
}

export async function sendPasswordReset({ email }: { email: string }): Promise<{ success: boolean; error?: string; devResetUrl?: string }> {
  const normalizedEmail = email.toLowerCase().trim();

  const user = await prisma.user.findUnique({
    where: { email: normalizedEmail },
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

  let sent = false;

  // Option 1: Resend API Key
  if (process.env.RESEND_API_KEY) {
    try {
      const { Resend } = await import("resend");
      const resend = new Resend(process.env.RESEND_API_KEY);
      const fromAddress = process.env.RESEND_FROM_EMAIL
        ? `${process.env.RESEND_FROM_NAME || "Threadline"} <${process.env.RESEND_FROM_EMAIL}>`
        : "onboarding@resend.dev";

      const { data: resendData, error: resendErr } = await resend.emails.send({
        from: fromAddress,
        to: normalizedEmail,
        subject: "Reset your Threadline password",
        html: `<div style="font-family: sans-serif; padding: 20px;">
          <h2>Password Reset Request</h2>
          <p>Hi ${user.firstName || "there"},</p>
          <p>You requested a password reset for your Threadline account. Click the button below to set a new password:</p>
          <p><a href="${resetUrl}" style="background-color: #059669; color: white; padding: 10px 18px; text-decoration: none; border-radius: 6px; font-weight: bold; display: inline-block;">Reset Password</a></p>
          <p style="color: #666; font-size: 12px;">This link will expire in 1 hour.</p>
        </div>`,
      });

      if (resendErr) {
        console.error("❌ Resend API Returned Error:", resendErr);
      } else {
        console.log("✅ Resend Email Sent Successfully ID:", resendData?.id);
        sent = true;
      }
    } catch (e) {
      console.error("Resend error sending reset password email:", e);
    }
  }

  // Option 2: SMTP / Nodemailer
  if (!sent && process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASSWORD) {
    try {
      const nodemailer = await import("nodemailer");
      const transporter = nodemailer.createTransport({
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
        subject: "Reset your Threadline password",
        html: `<div style="font-family: sans-serif; padding: 20px;">
          <h2>Password Reset Request</h2>
          <p>Hi ${user.firstName || "there"},</p>
          <p>You requested a password reset for your Threadline account. Click the button below to set a new password:</p>
          <p><a href="${resetUrl}" style="background-color: #059669; color: white; padding: 10px 18px; text-decoration: none; border-radius: 6px; font-weight: bold; display: inline-block;">Reset Password</a></p>
          <p style="color: #666; font-size: 12px;">This link will expire in 1 hour.</p>
        </div>`,
      });
      sent = true;
    } catch (e) {
      console.error("SMTP error sending reset password email:", e);
    }
  }

  // Always log reset link in server console for local testing
  console.log("\n=======================================================");
  console.log("🔑 [PASSWORD RESET LINK GENERATED]");
  console.log(`User: ${normalizedEmail}`);
  console.log(`Reset Link: ${resetUrl}`);
  console.log("=======================================================\n");

  return { success: true, devResetUrl: resetUrl };
}

export async function resetPassword(data: { token: string; newPassword: string }) {
  if (!data.token) {
    return { error: "Invalid or missing token." };
  }

  if (data.newPassword.length < 8) {
    return { error: "Password must be at least 8 characters long." };
  }

  const tokenHash = crypto.createHash("sha256").update(data.token).digest("hex");

  const resetRecord = await prisma.passwordResetToken.findUnique({
    where: { tokenHash },
  });

  if (!resetRecord || resetRecord.usedAt || resetRecord.expiresAt < new Date()) {
    return { error: "This password reset link is invalid or has expired." };
  }

  const hashedPassword = await bcrypt.hash(data.newPassword, 12);

  await prisma.$transaction([
    prisma.user.update({
      where: { id: resetRecord.userId },
      data: { password: hashedPassword },
    }),
    prisma.passwordResetToken.update({
      where: { id: resetRecord.id },
      data: { usedAt: new Date() },
    }),
  ]);

  return { success: true };
}
