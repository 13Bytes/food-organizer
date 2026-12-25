export function recipeTags(value?: string | null) {
  const tags = new Set<string>()
  for (const part of value?.split(",") ?? []) {
    const tag = part.trim().replace(/\s+/g, " ").normalize().toLowerCase()
    if (tag) tags.add(tag.replace(/^./u, (first) => first.toUpperCase()))
  }
  return [...tags]
}
