import { PrismaAdapter } from "@auth/prisma-adapter";
import { type DefaultSession, type NextAuthConfig } from "next-auth";
import DiscordProvider from "next-auth/providers/discord";
import CredentialsProvider from "next-auth/providers/credentials"
import type { Adapter } from 'next-auth/adapters';
import type { DefaultJWT } from "next-auth/jwt";

import { db } from "~/server/db";

/**
 * Module augmentation for `next-auth` types. Allows us to add custom properties to the `session`
 * object and keep type safety.
 *
 * @see https://next-auth.js.org/getting-started/typescript#module-augmentation
 */
declare module "next-auth" {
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

declare module "next-auth/jwt" {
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
    CredentialsProvider({
      name: 'Sign in (Test)',
      credentials: {
        username: { label: "Username", type: "text", },
        password: { label: "Password", type: "password" }
      },
      async authorize(credentials, req) {
        // just for development
        const user = { id: "cm9oe7lgq0001yh2gyuafthx6", name: 'Louis', email: 'coding@13bytes.de', groupId: "cm9oe7en50000yh2g8n7wgkvx" }
        if (user) {
          return user
        }
        
        // Return null if user data could not be retrieved
        return null
      }
    })
  ],
  adapter: PrismaAdapter(db) as Adapter,
  session: {
    strategy: "jwt",
  },
  callbacks: {
    session: ({ session, token }) => ({
      ...session,
      user: {
        ...session.user,
        id: token.sub,
        groupId: token.groupId,
      },
    }),
    jwt: ({ token, user }) => {
      if (user) {
        token.sub = user.id;
        token.groupId = user.groupId;
      }
      return token;
    }
  },
} satisfies NextAuthConfig;
