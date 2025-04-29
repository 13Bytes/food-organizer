import type { Adapter } from "@auth/core/adapters";
import type { DefaultJWT } from "@auth/core/jwt";
import Credentials from "@auth/core/providers/credentials";
import Logto from "@auth/core/providers/logto";
import type { DefaultSession } from "@auth/core/types";
import { PrismaAdapter } from "@auth/prisma-adapter";
import type { NextAuthConfig } from "next-auth";
import { env } from "~/env";
import { db } from "../db";

/**
 * Module augmentation for `next-auth` types. Allows us to add custom properties to the `session`
 * object and keep type safety.
 *
 * @see https://next-auth.js.org/getting-started/typescript#module-augmentation
 */
declare module "@auth/core/types" {
  interface Session extends DefaultSession {
    user: {
      id: string;
      groupId: string;
      // ...other properties
      // role: UserRole;
    } & DefaultSession["user"];
  }

  interface User {
    // ...other properties
    // role: UserRole;
    groupId: string;
  }
}

declare module "@auth/core/jwt" {
  interface JWT extends DefaultJWT {
    groupId: string
  }
}

/**
 * Options for NextAuth.js used to configure adapters, providers, callbacks, etc.
 *
 * @see https://next-auth.js.org/configuration/options
 */
export const authConfig = {
  providers: [
    ...(env.NODE_ENV === "development" ? [
      Credentials({
        name: 'Dev (hardcoded user)',
        credentials: {
        },
        async authorize(credentials, req) {
          // just for development
          const user = { id: "cm9oe7lgq0001yh2gyuafthx6", name: 'Louis', email: 'coding@13bytes.de', groupId: "cm9oe7en50000yh2g8n7wgkvx" }
          if (user) {
            return user
          }
          // Return null if user data could not be retrieved
          return null
        },
      }),
    ] : []),
    Logto({
      id: "lgt",
      issuer: env.NEXT_PUBLIC_AUTH_LOGTO_ISSUER,
      clientId: env.AUTH_LOGTO_ID,
      clientSecret: env.AUTH_LOGTO_SECRET,
      allowDangerousEmailAccountLinking: true,
    })
  ],
  adapter: PrismaAdapter(db) as Adapter,
  session: {
    strategy: "jwt",
  },
  callbacks: {
    jwt: async ({ token, user, trigger, profile, account, session }) => {
      if (user) {
        token.sub = user.id;
        token.groupId = user.groupId;
      }
      return token;
    },
    session: ({ session, token }) => ({
      ...session,
      user: {
        ...session.user,
        id: token.sub,
        groupId: token.groupId,
      },
    }),
  },
} satisfies NextAuthConfig;
