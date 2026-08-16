import NextAuth from "next-auth";
import { PrismaAdapter } from "@auth/prisma-adapter";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import { prisma } from "@/lib/prisma";
import bcrypt from "bcryptjs";
import { z } from "zod";

const credentialsSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
});

export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: PrismaAdapter(prisma),

  session: {
    strategy: "jwt",
    maxAge: 30 * 24 * 60 * 60, // 30 days
    updateAge: 24 * 60 * 60, // refresh once per day
  },

  pages: {
    signIn: "/sign-in",
    error: "/sign-in",
    verifyRequest: "/verify-email",
  },

  providers: [
    Google({
      clientId: process.env.GOOGLE_CLIENT_ID || process.env.AUTH_GOOGLE_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET || process.env.AUTH_GOOGLE_SECRET,
      allowDangerousEmailAccountLinking: true,
    }),
    Credentials({
      name: "credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        const parsed = credentialsSchema.safeParse(credentials);
        if (!parsed.success) return null;

        const user = await prisma.user.findUnique({
          where: { email: parsed.data.email.toLowerCase() },
        });

        if (!user || !user.password) return null;
        if (user.deletedAt) return null;

        const valid = await bcrypt.compare(parsed.data.password, user.password);
        if (!valid) return null;

        return {
          id: user.id,
          email: user.email,
          name: `${user.firstName ?? ""} ${user.lastName ?? ""}`.trim(),
          image: user.imageUrl,
          firstName: user.firstName,
          lastName: user.lastName,
        };
      },
    }),
  ],

  callbacks: {
    async jwt({ token, user, trigger, session }) {
      if (user) {
        token.userId = user.id;
        token.email = user.email!;
        token.firstName = (user as any).firstName;
        token.lastName = (user as any).lastName;
      }

      if (trigger === "update" && session?.user) {
        if (session.user.firstName !== undefined) token.firstName = session.user.firstName;
        if (session.user.lastName !== undefined) token.lastName = session.user.lastName;
        if (session.user.organizationId !== undefined) token.organizationId = session.user.organizationId;
        if (session.user.orgName !== undefined) token.orgName = session.user.orgName;
        if (session.user.role !== undefined) token.role = session.user.role;
      }

      if (token.userId) {
        const targetOrgId = token.organizationId as string | undefined;

        const membership = await prisma.orgMembership.findFirst({
          where: {
            userId: token.userId as string,
            deletedAt: null,
            ...(targetOrgId ? { organizationId: targetOrgId } : {}),
          },
          include: { organization: true },
          orderBy: { createdAt: "asc" },
        });

        if (membership) {
          token.organizationId = membership.organizationId;
          token.orgName = membership.organization.name;
          token.role = membership.role;
        } else {
          // Fallback to first available active membership if targetOrgId is invalid
          const fallback = await prisma.orgMembership.findFirst({
            where: {
              userId: token.userId as string,
              deletedAt: null,
            },
            include: { organization: true },
            orderBy: { createdAt: "asc" },
          });

          if (fallback) {
            token.organizationId = fallback.organizationId;
            token.orgName = fallback.organization.name;
            token.role = fallback.role;
          } else {
            token.organizationId = null;
            token.orgName = null;
            token.role = null;
          }
        }
      }

      return token;
    },

    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.userId as string;
        session.user.email = token.email as string;
        session.user.organizationId = token.organizationId as string | null;
        session.user.orgName = token.orgName as string | null;
        session.user.role = token.role as string | null;
        session.user.firstName = token.firstName as string | null;
        session.user.lastName = token.lastName as string | null;
      }
      return session;
    },
  },
});
