# Food Organizer
> TDDD27 Advanced Web Programming 
## Open ToDos
- [ ] Kategory of recipes
- [ ] "Delete all" in Search-Fields 
- [ ] real-time sync of shopping-list
- [ ] images of recipes
- [ ] Create new ingredient (inline in recipe) breaks after beeing closed once
### Optional 
- [ ] Calculate recipe for different servings
- [ ] send reminders (e.g. SMS) to all participants
- [ ] user-user interaction?  - collaborative editing?



# Functional and technological specification
(Submission for April 11)

## Functional specification
The app should simplify the creation of grocery shopping lists based on recipes and meal plans.
The idea is that users can create recipes on the website, which then can be scheduled to be cooked on specific dates.
Based on this meal plan for the next couple of days, a grocery list will be created.
All data (recipes, meal plans and shopping list) will be shared across a group of people (e.g. a family), each user with an individual account.


## Technological specification
**NextJS** (in typescript) will be used for both frontend (React) and backend (Node.js server).
This lets the project use latest developments in server-side rendering, streaming with selective hydration and server-actions where possible.

**tRPC** will be used as a typesafe and structured way to write functions on the backend which can be called  from the frontend with the network layer abstracted away (similar to React Server Actions).
tRCP internally uses TanStack Query for fetching and caching.

**Prisma** will be used as a database ORM to access a SQLite DB.

**Tailwind** will be used to style components.

**NextAuth** will be used to authentification.


### Database Model
A first idea of the Database-Model: ![Database-Model](./images/DatabaseInitialIdea.png)

