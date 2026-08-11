"use server";
import { auth, clerkClient } from "@clerk/nextjs/server";
import { prisma } from "@/lib/prisma";

export async function updateUserName(firstName: string, lastName: string) {
  const { userId } = await auth();
  if (!userId) return { success: false, error: "Unauthorized" };

  try {
    const client = await clerkClient();
    await client.users.updateUser(userId, {
      firstName,
      lastName,
    });

    await prisma.user.update({
      where: { clerkUserId: userId },
      data: { firstName, lastName },
    });

    return { success: true };
  } catch (error) {
    console.error("Failed to update user name", error);
    return { success: false, error: "Failed to save profile details." };
  }
}
