import { createRoot } from "react-dom/client"
import { Suspense, useState } from "react"
import "../../src/styles/globals.css"
import Shopping from "../../src/app/shopping/page"
import Calendar from "../../src/app/calendar/page"
import Ingredients from "../../src/app/ingredients/page"
import Recipes from "../../src/app/recipes/page"
import RecipeTools from "../../src/app/_components/recipeTools"
import EditRecipe from "../../src/app/_components/editRecipe"
import RecipeInstructions from "../../src/app/_components/recipeInstructions"
import { navigate, usePathname } from "./navigation"
import { failNextMutation, usePreviewRecipe } from "./trpc"

// This standalone fixture never contacts the application API or third-party services.
window.fetch = async () => {
  throw new Error("Network requests are disabled in the local fixture preview.")
}
function App() {
  const page = usePathname()
  const recipe = usePreviewRecipe(page.split("/")[2])
  const [notice, setNotice] = useState("")
  return (
    <>
      <header className="border-base-300 bg-base-100 mb-6 border-b p-3">
        <div className="mx-auto max-w-6xl">
          <p className="text-base-content/80 mb-2 text-xs">
            LOCAL FIXTURE PREVIEW · No account or real data
          </p>
          <nav className="flex flex-wrap gap-2" aria-label="Preview pages">
            {[
              "shopping",
              "calendar",
              "ingredients",
              "recipes",
              "recipe-tools",
              "recipe-edit",
            ].map((name) => (
              <button
                key={name}
                className={`btn btn-sm ${page === `/${name}` ? "btn-primary" : "btn-ghost"}`}
                onClick={() => navigate(`/${name}`)}
              >
                {name.replace("-", " ")}
              </button>
            ))}
            <button
              className="btn btn-sm btn-outline"
              onClick={() => {
                failNextMutation()
                setNotice(
                  "The next save/check will fail safely. Retry it to succeed.",
                )
              }}
            >
              Fail next save
            </button>
          </nav>
          {notice && (
            <p role="status" className="mt-2 text-sm">
              {notice}
            </p>
          )}
        </div>
      </header>
      <main>
        <Suspense fallback={<p className="p-4">Loading preview…</p>}>
          {page === "/calendar" ? (
            <Calendar />
          ) : page === "/ingredients" ? (
            <Ingredients />
          ) : page === "/recipes" ? (
            <Recipes />
          ) : page === "/recipe-edit" ||
            page.endsWith("/edit") ||
            page === "/recipes/new" ? (
            <EditRecipe id={page === "/recipes/new" ? undefined : recipe.id} />
          ) : page === "/recipe-tools" || page.startsWith("/recipes/") ? (
            <div className="mx-auto max-w-3xl space-y-5 px-4 pb-10">
              <h1 className="text-3xl font-bold">{recipe.name}</h1>
              <p>{recipe.description}</p>
              <RecipeTools recipe={recipe} />
              <RecipeInstructions value={recipe.instructions} />
            </div>
          ) : (
            <Shopping />
          )}
        </Suspense>
      </main>
    </>
  )
}
createRoot(document.getElementById("root")!).render(<App />)
