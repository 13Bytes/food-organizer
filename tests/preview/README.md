# Local visual preview

Run `npm run preview:ui`, then open <http://127.0.0.1:4173/>.

This standalone Vite entry point renders the application's actual daily pages,
form fields, recipe tools, editor, and Tailwind/DaisyUI stylesheet. It is not a
Next.js application route and is not included in the production deployment.

The navigation switches between shopping, calendar, ingredients, recipes, recipe
tools, and the recipe editor. Mutations update an in-memory fixture store; refresh
the browser to reset the data. Use **Fail next save** to inspect pending states,
error messages, retained form values, and retry behavior. No account is required.

The fixture adapters replace tRPC, Clerk, and Next navigation. `window.fetch` is
blocked so uploads and API/provider requests cannot leave this preview. The local
Vite server only binds to `127.0.0.1:4173`.

This checks visual layout and client interactions. It does not validate real
authentication, database constraints, authorization, or Redis synchronization.
