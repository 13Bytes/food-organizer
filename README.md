# Organize Your Food Like Never Before

**Recipe Management + Meal Planning = Automatic Shopping List**

Use for free at: [food.13bytes.de](https://food.13bytes.de/)

## Further developments
- [ ] Images inside recipes
- [ ] Edit/delete categories after creation
- [ ] Custom shopping-list item: select existing ingredient
- [ ] Dark-mode is pretty low on contrast - hard to read
- [ ] Calculate recipe for different servings
- [ ] Edit custom items on ShoppingList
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
<summary>Technical details</summary>

#### Database Model
A rough idea of the Database-Model: ![Database-Model](./images/Database-2025-06.png)

</details>