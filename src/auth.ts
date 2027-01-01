import NextAuth from "next-auth";
import { PrismaAdapter } from "@auth/prisma-adapter";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import { clientId, clientSecret, googleEnabled, googleProfile } from "@/lib/google-auth";
import type { Adapter } from "next-auth/adapters";
import { prisma } from "@/lib/prisma";
import { hashPassword, verifyPassword } from "@/lib/password";
import { allowRequest } from "@/lib/runtime-store";
import { z } from "zod";

const credentialsSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(8),
});

const adapter: Adapter = {
  ...PrismaAdapter(prisma),
  // Only Google creates users through this adapter. Password signup uses registerUser.
  async createUser(user) {
    const created = await prisma.user.create({data:{
      email: user.email, firstName: user.firstName, lastName: user.lastName,
      imageUrl: user.image, emailVerified: new Date(),
    },select:{id:true,email:true,firstName:true,lastName:true,imageUrl:true,emailVerified:true}});
    return {...created, image:created.imageUrl};
  },
};

export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter,
  useSecureCookies: process.env.NODE_ENV === "production" || process.env.AUTH_URL?.startsWith("https://") || undefined,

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
    ...(googleEnabled ? [Google({
      clientId, clientSecret, profile: googleProfile,
      // Avoid a discovery round trip on every sign-in. Auth.js still handles OIDC and PKCE.
      authorization: "https://accounts.google.com/o/oauth2/v2/auth",
    })] : []),
    Credentials({
      name: "credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        const parsed = credentialsSchema.safeParse(credentials);
        if (!parsed.success || !await allowRequest("login", parsed.data.email.toLowerCase(), 10, 300)) return null;

        const user = await prisma.user.findUnique({
          where: { email: parsed.data.email.toLowerCase() },
        });

        if (!user || !user.password) return null;
        if (user.deletedAt) return null;

        const valid = await verifyPassword(parsed.data.password, user.password);
        if (!valid) return null;
        if (user.password.startsWith("$2") && Buffer.byteLength(parsed.data.password) <= 72) {
          const updated = await prisma.user.updateMany({
            where: { id: user.id, password: user.password, deletedAt: null },
            data: { password: await hashPassword(parsed.data.password) },
          });
          if (!updated.count) return null;
        }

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
    async signIn({ account, user, profile }) {
      if (account?.provider !== "google") return account?.provider === "credentials";
      if (profile?.email_verified !== true || !user.email || profile.sub !== account.providerAccountId) return false;
      const linked = await prisma.account.findUnique({
        where:{provider_providerAccountId:{provider:"google",providerAccountId:account.providerAccountId}},
        select:{user:{select:{id:true,deletedAt:true}}},
      });
      return !linked || (!linked.user.deletedAt && linked.user.id === user.id);
    },
    async jwt({ token, user, trigger, session }) {
      if (user) {
        token.userId = user.id;
        token.email = user.email!;
        token.firstName = user.firstName;
        token.lastName = user.lastName;
        if ("imageUrl" in user && typeof user.imageUrl === "string") token.picture = user.imageUrl;
        token.name = [user.firstName,user.lastName].filter(Boolean).join(" ") || user.name || null;
      }

      if (trigger === "update" && session?.user) {
        if (session.user.firstName !== undefined) token.firstName = session.user.firstName;
        if (session.user.lastName !== undefined) token.lastName = session.user.lastName;
        const requested = session.user.organizationId;
        if (typeof requested === "string" && requested.length > 0 && requested.length <= 128) {
          token.organizationId = requested;
        }
      }

      if (token.userId) {
        const targetOrgId = token.organizationId as string | undefined;

        const membership = await prisma.orgMembership.findFirst({
          where: {
            userId: token.userId, user: { deletedAt: null },
            deletedAt: null,
            ...(targetOrgId ? { organizationId: targetOrgId } : {}),
          },
          select: { organizationId:true, role:true, organization:{select:{name:true}} },
          orderBy: { createdAt: "asc" },
        });

        if (membership) {
          token.organizationId = membership.organizationId;
          token.orgName = membership.organization.name;
          token.role = membership.role;
        } else {
          // Fallback to first available active membership if targetOrgId is invalid
          const fallback = targetOrgId && await prisma.orgMembership.findFirst({
            where: {
              userId: token.userId, user: { deletedAt: null },
              deletedAt: null,
            },
            select: { organizationId:true, role:true, organization:{select:{name:true}} },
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
