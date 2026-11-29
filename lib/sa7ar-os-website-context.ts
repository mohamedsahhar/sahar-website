import { AsyncLocalStorage } from "node:async_hooks"

export const websiteAdminContext = new AsyncLocalStorage<{ actor: string }>()
