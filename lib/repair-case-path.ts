import { createSlug } from "./naming"

export const dysonCaseSlug = "dyson-v11-brush-bar-motor-repair"
export const legacyDysonCaseSlug = "dyson-v11-brush-bar-motor-not-spinning-cleaner-head-motor-repair-and-replacement-موتور-فرشاة-مكنسة-دايسون-v11-لا-يدور-اصلاح-واستبدال-موتور-راس-التنظيف"

export function repairCasePath(slug: string) {
  return `/cases/${encodeURIComponent(slug === legacyDysonCaseSlug ? dysonCaseSlug : slug)}`
}

export function repairCaseSlugBase(title: string, deviceName = "") {
  const englishTitle = title.split(/\p{Script=Arabic}/u, 1)[0]
  const slug = createSlug(englishTitle).replace(/[^a-z0-9-]/g, "")
  const deviceSlug = createSlug(deviceName).replace(/[^a-z0-9-]/g, "")
  return (slug || (deviceSlug ? `${deviceSlug}-repair` : "repair-case"))
    .slice(0, 80).replace(/-+$/, "")
}
