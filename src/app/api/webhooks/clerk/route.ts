import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { Webhook } from "svix";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const rawBody = await req.text();
    const headersList = await headers();

    const svixId = headersList.get("svix-id");
    const svixTimestamp = headersList.get("svix-timestamp");
    const svixSignature = headersList.get("svix-signature");

    if (!svixId || !svixTimestamp || !svixSignature) {
      return NextResponse.json({ error: "Missing svix headers" }, { status: 400 });
    }

    const secret = process.env.CLERK_WEBHOOK_SECRET;
    if (!secret) {
      console.error("Missing CLERK_WEBHOOK_SECRET");
      return NextResponse.json({ error: "Webhook secret not configured" }, { status: 500 });
    }

    const wh = new Webhook(secret);
    let payload: any;
    try {
      payload = wh.verify(rawBody, {
        "svix-id": svixId,
        "svix-timestamp": svixTimestamp,
        "svix-signature": svixSignature,
      });
    } catch (err) {
      console.error("Webhook verification failed:", err);
      return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
    }

    const eventType = payload.type;
    const data = payload.data;

    if (eventType === "user.created" || eventType === "user.updated") {
      await prisma.user.upsert({
        where: { clerkUserId: data.id },
        create: {
          clerkUserId: data.id,
          email: data.email_addresses?.[0]?.email_address ?? "",
          firstName: data.first_name,
          lastName: data.last_name,
          imageUrl: data.image_url,
        },
        update: {
          email: data.email_addresses?.[0]?.email_address ?? "",
          firstName: data.first_name,
          lastName: data.last_name,
          imageUrl: data.image_url,
          deletedAt: null,
        },
      });
    } else if (eventType === "user.deleted") {
      await prisma.user.updateMany({
        where: { clerkUserId: data.id },
        data: { deletedAt: new Date() },
      });
    } else if (eventType === "organizationMembership.created") {
      const clerkUserId = data.public_user_data.user_id;
      const clerkOrgId = data.organization.id;
      const clerkRole = data.role;

      const role = clerkRole === "org:admin" ? "OWNER" : "PRODUCTION_DEPARTMENT";

      const organization = await prisma.organization.findUnique({
        where: { clerkOrgId },
      });

      if (organization) {
        const localUser = await prisma.user.findUnique({
          where: { clerkUserId },
        });

        await prisma.orgMembership.upsert({
          where: {
            clerkUserId_organizationId: {
              clerkUserId,
              organizationId: organization.id,
            },
          },
          create: {
            clerkUserId,
            userId: localUser?.id,
            organizationId: organization.id,
            role,
          },
          update: {
            role,
            userId: localUser?.id,
            deletedAt: null,
          },
        });
      }
    } else if (eventType === "organizationMembership.deleted") {
      const clerkUserId = data.public_user_data.user_id;
      const clerkOrgId = data.organization.id;

      const organization = await prisma.organization.findUnique({
        where: { clerkOrgId },
      });

      if (organization) {
        await prisma.orgMembership.updateMany({
          where: {
            clerkUserId,
            organizationId: organization.id,
          },
          data: { deletedAt: new Date() },
        });
      }
    }

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error("Clerk Webhook Error:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
