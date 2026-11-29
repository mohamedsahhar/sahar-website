import type { NextAuthOptions } from "next-auth"
import CredentialsProvider from "next-auth/providers/credentials"
import bcrypt from "bcryptjs"
import { prisma } from "@/lib/prisma"

const SESSION_MAX_AGE = 15 * 60

export const authOptions: NextAuthOptions = {
  providers: [
    CredentialsProvider({
      name: "Admin Login",
      credentials: {
        username: { label: "Username", type: "text" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        if (!credentials) return null
        const username = String(credentials.username || "").trim().toLowerCase()
        const password = String(credentials.password || "")
        if (!username || !password) return null

        const user = await prisma.user.findUnique({ where: { username } })
        if (!user?.isActive || !(await bcrypt.compare(password, user.password))) return null
        if (!(["EDITOR", "ADMIN", "SUPER_ADMIN"] as const).includes(user.role)) return null

        await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } })
        return { id: String(user.id), role: user.role as "EDITOR" | "ADMIN" | "SUPER_ADMIN", name: user.name || user.username }
      },
    }),
  ],

  pages: {
    signIn: "/admin/login",
  },

  session: {
    strategy: "jwt",
    maxAge: SESSION_MAX_AGE,
    updateAge: 0,
  },

  jwt: {
    maxAge: SESSION_MAX_AGE,
  },

  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id
        token.role = user.role
        token.name = user.name
      }
      return token
    },

    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.id as string
        session.user.role = token.role as "EDITOR" | "ADMIN" | "SUPER_ADMIN" | undefined
        session.user.name = token.name as string
      }
      return session
    },
  },
}
