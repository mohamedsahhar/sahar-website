import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";

import AdminShell from "../AdminShell";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getServerSession(authOptions);

  const user = session?.user?.id && session.user.role
    ? await prisma.user.findUnique({ where: { id: Number(session.user.id) }, select: { name: true, username: true, role: true, isActive: true } })
    : null;

  if (!session || !user?.isActive || !["EDITOR", "ADMIN", "SUPER_ADMIN"].includes(user.role)) {
    redirect("/admin/login");
  }

  return <AdminShell role={user.role} userName={user.name || user.username}>{children}</AdminShell>;
}
