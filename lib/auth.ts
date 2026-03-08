import { NextAuthOptions } from "next-auth";
import GithubProvider from "next-auth/providers/github";
import { PrismaAdapter } from "@next-auth/prisma-adapter";
import { PrismaClient } from "@prisma/client";
import { prisma } from "@/lib/db";

export const authOptions: NextAuthOptions = {
  adapter: PrismaAdapter(prisma as unknown as PrismaClient),
  providers: [
    GithubProvider({
      clientId: process.env.GITHUB_CLIENT_ID!,
      clientSecret: process.env.GITHUB_CLIENT_SECRET!,
      authorization: {
        params: {
          scope: "read:user user:email repo",
        },
      },
    }),
  ],
  callbacks: {
    async session({ session, user }) {
      if (session.user) {
        session.user.id = user.id;
        // Retrieve the GitHub access token for API calls
        const account = await prisma.account.findFirst({
          where: {
            userId: user.id,
            provider: "github",
          },
        });
        if (account) {
          session.accessToken = account.access_token ?? undefined;
          session.githubLogin = (user as any).githubLogin ?? undefined;
        }
      }
      return session;
    },
    async signIn({ user, profile }) {
      // Store GitHub login — use updateMany so it never throws if user isn't
      // yet committed (PrismaAdapter creates the record after this callback).
      if (profile && "login" in profile && user.id) {
        try {
          await prisma.user.updateMany({
            where: { id: user.id },
            data: { githubLogin: (profile as { login: string }).login },
          });
        } catch {
          // Non-critical — githubLogin will be null but auth still succeeds
        }
      }
      return true;
    },
  },
  pages: {
    signIn: "/",
    error: "/",
  },
  session: {
    strategy: "database",
  },
};

// Augment the session type
declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      name?: string | null;
      email?: string | null;
      image?: string | null;
    };
    accessToken?: string;
    githubLogin?: string;
  }
}
