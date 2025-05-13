# Food Organizer
> TDDD27 Advanced Web Programming 
## Open ToDos
- [ ] Bug: Join group: nothing happens
- [ ] Bug: Meal; time-update buggy on mac
- [ ] Add weekdays to timeline (recolor weekends)
- [ ] Category of Food-Items
- [ ] Category of recipes
- [ ] SMS notification
- [ ] "Delete all" in Search-Fields 
- [ ] Remove somebody/yourself from group
- [ ] Images of recipes
- [ ] Comment / Like on recipe

### Optional 
- [ ] Timeline: Click on Time prefills with time
- [ ] Calculate recipe for different servings
- [ ] send reminders (e.g. SMS) to all participants
- [ ] user-user interaction?  - collaborative editing?
- [ ] Real-Time sync uses Redis

### Feedback
- [ ] Uni-Pack Symbol is confusiong
- [ ] Increase color-differences in timeline-view between day-segments
- [ ] Timeline-view: To agresive flex (items very fast bigger than others)



# Features
- Responsive design for desktop & mobil (+ dark-mode based on system-setting)
- CI/CD: Automatic builds and Deployment (of main-branch) to https://food.13bytes.de
- Auth through JWT (using Clerk)
- Secure Group-segmentation
- Fully Typesafe, Front- & Backend completely linked 💙
- Current React/Next Technologies (App-router, SSR, SSC, Edge-Deployment)
- [Production-version](https://food.13bytes.de) with real users



# Local Deployment (Development):
## Requirements:
- MySQL DB (e.g. running in docker: `docker run --name FO-db --detach -e MYSQL_ROOT_PASSWORD=mypass -p 3306:3306 mariadb`)
- Redis (e.g. running in docker: `docker run --name FO-redis --detach -p 6379:6379 redis`)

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