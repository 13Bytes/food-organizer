import { recipeTags } from "~/lib/recipeTags"

export default function RecipeTagList({ value }: { value: string | null }) {
  const tags = recipeTags(value)
  if (!tags.length) return null
  return (
    <ul className="flex flex-wrap gap-1.5">
      {tags.map((tag) => (
        <li
          key={tag}
          className="bg-base-200 rounded-full px-2.5 py-1 text-xs font-medium wrap-anywhere"
        >
          {tag}
        </li>
      ))}
    </ul>
  )
}
