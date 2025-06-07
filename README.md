# Food Organizer
> TDDD27 Advanced Web Programming

## Project Presentation:
[https://youtu.be/MzPbfxYyqK0](https://youtu.be/MzPbfxYyqK0)

## Code Presentation:
[https://youtu.be/KlyqqcvdsJc](https://youtu.be/KlyqqcvdsJc)


## Further developments
- [ ] Images inside recipes
- [ ] Remove somebody/yourself from group
- [ ] Edit/delete categories after creation
- [ ] Custom shopping-list item: select existing ingredient
- [ ] Dark-mode is pretty low on contrast - hard to read
- [ ] Calculate recipe for different servings
- [ ] Edit custom items on ShoppingList
- [ ] Collaborative editing of recipes?
- [ ] Meal: time-update-field buggy on mac


# Features
- Responsive design for desktop & mobil (+ dark-mode based on system-setting)
- CI/CD: Automatic builds and Deployment (of main-branch) to https://food.13bytes.de
- Auth through JWT (using Clerk)
- Live-Sync of Shopping-List across devices
- Daily SMS Notifications
- Full group-segmentation
- Actual security (of API-requests, ...)
- Fully Typesafe, Front- & Backend completely linked 💙
- Current React/Next Technologies (App-router, SSR, SSC, Edge-Deployment)
- [Production-version](https://food.13bytes.de) with real users (free registration)



# Local Deployment (Development):
## Requirements:
- MySQL DB (e.g. running in docker: `docker run --name FO-db --detach -e MYSQL_ROOT_PASSWORD=mypass -p 3306:3306 mariadb`)
- Redis (e.g. running in docker: `docker run --name FO-redis --detach -p 6379:6379 redis`)


## Common Tasks
- Create DB migration to new schema: `npx prisma migrate dev --name <description>`
- Apply migration on dev-db `npx prisma migrate deploy`\
  (Production will auto-migrate with next build)
---

<details>
<summary>Archive of Submission@11.04.2025: <b>Functional and technological specification</b></summary>

### Functional specification
The app should simplify the creation of grocery shopping lists based on recipes and meal plans.
The idea is that users can create recipes on the website, which then can be scheduled to be cooked on specific dates.
Based on this meal plan for the next couple of days, a grocery list will be created.
All data (recipes, meal plans and shopping list) will be shared across a group of people (e.g. a family), each user with an individual account.


### Technological specification
**NextJS** (in typescript) will be used for both frontend (React) and backend (Node.js server).
This lets the project use latest developments in server-side rendering, streaming with selective hydration and server-actions where possible.

**tRPC** will be used as a typesafe and structured way to write functions on the backend which can be called  from the frontend with the network layer abstracted away (similar to React Server Actions).
tRCP internally uses TanStack Query for fetching and caching.

**Prisma** will be used as a database ORM to access a SQLite DB.

**Tailwind** will be used to style components.

**NextAuth** will be used to authentification.

#### Database Model
A first idea of the Database-Model: ![Database-Model](./images/DatabaseInitialIdea.png)


</details>