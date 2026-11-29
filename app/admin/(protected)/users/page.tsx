"use client"

import { FormEvent, useEffect, useState } from "react"

type AdminUser = { id: number; username: string; name: string | null; email: string | null; role: string; isActive: boolean; lastLoginAt: string | null }
type ProfileDraft = { username: string; name: string; email: string; role: string }

export default function UsersPage() {
  const [users, setUsers] = useState<AdminUser[]>([])
  const [currentUserId, setCurrentUserId] = useState<number | null>(null)
  const [form, setForm] = useState({ username: "", name: "", email: "", password: "", role: "EDITOR" })
  const [profiles, setProfiles] = useState<Record<number, ProfileDraft>>({})
  const [passwords, setPasswords] = useState<Record<number, string>>({})
  const [currentPassword, setCurrentPassword] = useState("")
  const [error, setError] = useState("")
  const [message, setMessage] = useState("")
  const [busy, setBusy] = useState(false)

  async function loadUsers() {
    const response = await fetch("/api/admin/users", { cache: "no-store" })
    const data = await response.json()
    if (!response.ok) throw new Error(data.error || "Unable to load users")
    setUsers(data.users || [])
    setCurrentUserId(data.currentUserId || null)
    setProfiles(Object.fromEntries((data.users || []).map((user: AdminUser) => [user.id, { username: user.username, name: user.name || "", email: user.email || "", role: user.role }])))
  }

  useEffect(() => { void loadUsers().catch((e) => setError(e.message)) }, [])

  async function request(method: "POST" | "PATCH", body: Record<string, unknown>, success: string) {
    setBusy(true); setError(""); setMessage("")
    try {
      const response = await fetch("/api/admin/users", { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || "Unable to update user")
      setMessage(success); await loadUsers()
      return data
    } catch (e) { setError(e instanceof Error ? e.message : "Unable to update user"); return null } finally { setBusy(false) }
  }

  async function createUser(event: FormEvent) {
    event.preventDefault()
    const data = await request("POST", form, `Administrator ${form.username} created.`)
    if (data) setForm({ username: "", name: "", email: "", password: "", role: "EDITOR" })
  }

  async function saveProfile(user: AdminUser) {
    const profile = profiles[user.id]
    if (!profile) return
    await request("PATCH", { id: user.id, ...profile }, `Profile updated for ${profile.username}.`)
  }

  async function changePassword(user: AdminUser) {
    const password = passwords[user.id] || ""
    const data = await request("PATCH", { id: user.id, password, ...(user.role === "SUPER_ADMIN" ? { currentPassword } : {}) }, `Password changed for ${user.username}.`)
    if (data) { setPasswords((value) => ({ ...value, [user.id]: "" })); setCurrentPassword("") }
  }

  return <div className="space-y-8">
    <div><h1 className="text-2xl font-bold">Admin Users</h1><p className="mt-1 text-sm text-gray-600">Create accounts, edit profiles, change passwords, or deactivate access.</p></div>
    {error && <div className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</div>}
    {message && <div className="rounded-lg bg-green-50 p-3 text-sm text-green-700">{message}</div>}

    <form onSubmit={createUser} className="grid gap-3 rounded-xl border bg-white p-5 sm:grid-cols-2">
      <h2 className="text-lg font-semibold sm:col-span-2">Add administrator</h2>
      <input required minLength={3} placeholder="Username" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} className="rounded-lg border p-2" />
      <input placeholder="Display name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="rounded-lg border p-2" />
      <input type="email" placeholder="Email (optional)" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="rounded-lg border p-2" />
      <input required minLength={6} type="password" placeholder="Initial password (6+ characters)" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="rounded-lg border p-2" />
      <label className="text-sm sm:col-span-2">Role<select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} className="mt-1 w-full rounded-lg border p-2"><option value="EDITOR">Editor</option><option value="ADMIN">Administrator</option></select></label>
      <button disabled={busy} className="rounded-lg bg-black px-4 py-2 text-white disabled:opacity-50 sm:col-span-2">{busy ? "Saving…" : "Create Administrator"}</button>
    </form>

    <div className="space-y-4">
      {users.map((user) => {
        const profile = profiles[user.id] || { username: user.username, name: user.name || "", email: user.email || "", role: user.role }
        const isSuperAdmin = user.role === "SUPER_ADMIN"
        const isSelf = user.id === currentUserId
        return <section key={user.id} className="rounded-xl border bg-white p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2"><div><h2 className="font-semibold">User #{user.id} · {user.username}</h2><p className="text-sm text-gray-500">{user.role} · {user.isActive ? "Active" : "Inactive"} · Last login: {user.lastLoginAt ? new Date(user.lastLoginAt).toLocaleString() : "Never"}</p></div>{isSuperAdmin && <span className="rounded-full bg-blue-50 px-3 py-1 text-xs text-blue-700">Protected from deactivation</span>}</div>
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="text-sm">Username<input value={profile.username} onChange={(e) => setProfiles({ ...profiles, [user.id]: { ...profile, username: e.target.value } })} className="mt-1 w-full rounded-lg border p-2" /></label>
            <label className="text-sm">Display name<input value={profile.name} onChange={(e) => setProfiles({ ...profiles, [user.id]: { ...profile, name: e.target.value } })} className="mt-1 w-full rounded-lg border p-2" /></label>
            <label className="text-sm">Email<input type="email" value={profile.email} onChange={(e) => setProfiles({ ...profiles, [user.id]: { ...profile, email: e.target.value } })} className="mt-1 w-full rounded-lg border p-2" /></label>
          </div>
          {!isSuperAdmin && <label className="mt-3 block max-w-sm text-sm">Role<select value={profile.role} onChange={(e) => setProfiles({ ...profiles, [user.id]: { ...profile, role: e.target.value } })} className="mt-1 w-full rounded-lg border p-2"><option value="EDITOR">Editor</option><option value="ADMIN">Administrator</option></select></label>}
          <button type="button" disabled={busy} onClick={() => void saveProfile(user)} className="mt-3 rounded-lg border px-4 py-2 disabled:opacity-40">Save profile</button>

          <div className="mt-5 border-t pt-4"><h3 className="font-medium">{isSuperAdmin && isSelf ? "Change your password" : "Reset password"}</h3><div className="mt-2 flex flex-wrap gap-2">{isSuperAdmin && isSelf && <input type="password" placeholder="Current password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} className="rounded-lg border p-2" />}<input type="password" minLength={6} placeholder="New password (6+ characters)" value={passwords[user.id] || ""} onChange={(e) => setPasswords({ ...passwords, [user.id]: e.target.value })} className="rounded-lg border p-2" /><button type="button" disabled={busy || (passwords[user.id] || "").length < 6 || (isSuperAdmin && isSelf && !currentPassword)} onClick={() => void changePassword(user)} className="rounded-lg bg-black px-4 py-2 text-white disabled:opacity-40">{isSuperAdmin && isSelf ? "Change password" : "Reset password"}</button></div></div>

          {!isSuperAdmin && <div className="mt-5 border-t pt-4"><button type="button" disabled={busy} onClick={() => void request("PATCH", { id: user.id, isActive: !user.isActive }, `${user.username} ${user.isActive ? "deactivated" : "activated"}.`)} className="rounded-lg border px-4 py-2">{user.isActive ? "Deactivate user" : "Activate user"}</button></div>}
        </section>
      })}
    </div>
  </div>
}
