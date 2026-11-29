import { websiteAdminContext } from "@/lib/sa7ar-os-website-context";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";

import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const ALLOWED_ADMIN_ROLES = new Set(["EDITOR", "ADMIN", "SUPER_ADMIN"]);
const ALLOWED_MANAGER_ROLES = new Set(["ADMIN", "SUPER_ADMIN"]);

export async function requireAdminSession() {
  if (websiteAdminContext.getStore()) return { user: { id: 0, role: "SUPER_ADMIN" } };
  const session = await getServerSession(authOptions);

  if (!session?.user) {
    return {
      response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }

  if (!session.user.id || !session.user.role || !ALLOWED_ADMIN_ROLES.has(session.user.role)) {
    return {
      response: NextResponse.json({ error: "Forbidden" }, { status: 403 }),
    };
  }

  const user = await prisma.user.findUnique({
    where: { id: Number(session.user.id) },
    select: { id: true, role: true, isActive: true },
  });
  if (!user?.isActive || !ALLOWED_ADMIN_ROLES.has(user.role)) {
    return { response: NextResponse.json({ error: "Forbidden" }, { status: 403 }) };
  }

  return { session, user };
}

export async function requireSuperAdminSession() {
  const auth = await requireAdminSession();
  if ("response" in auth) return auth;
  if (auth.user.role !== "SUPER_ADMIN") {
    return { response: NextResponse.json({ error: "Forbidden" }, { status: 403 }) };
  }
  return auth;
}

export async function requireManagerSession() {
  const auth = await requireAdminSession();
  if ("response" in auth) return auth;
  if (!ALLOWED_MANAGER_ROLES.has(auth.user.role)) {
    return { response: NextResponse.json({ error: "Forbidden" }, { status: 403 }) };
  }
  return auth;
}
