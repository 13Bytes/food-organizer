import { recipeTags } from "~/lib/recipeTags"
import { isValidTimeZone } from "~/lib/dates";
import { zInstructions } from "./instructions";
import { z } from "zod"
import { zId, zIdWithMessage, zObjId } from "~/types/generalZod"


export const zRecipeFoodItem = z.object({
  id: zId,
  recipeId: zId,
  foodItemId: zId,
  quantityPerServing: z.number(),
  details: z.string().optional(),
})
export type zRecipeFoodItemType = z.infer<typeof zRecipeFoodItem>;

export const zFoodItem = z.object({
  id: zId.optional(),
  name: z.string().trim().min(1, { message: "Name is required" }).max(191),
  details: z.string().optional(),
  description: z.string().optional(),
  unit: z.string().trim().max(50),
  multiples: z.number().positive(),
  shoppingIgnore: z.boolean().default(false).optional(),
  categoryId: zId.nullish()
});
export type zFoodItemType = z.infer<typeof zFoodItem>

export const zCreateRecipe = z.object({
  tags: z.string().max(1000).transform(value => recipeTags(value).join(", ")).pipe(z.string().max(1000)).optional(),
  name: z.string().trim().min(3, { message: "Name is required" }).max(191),
  description: z.string().max(20_000),
  image: z.union([z.literal(""), z.string().url().startsWith("https://").max(2000)]).optional(),
  servings: z.number().int().min(1, { message: "Number of servings must be at least one" }).max(100),
  totalTimeMin: z.number().int().nonnegative().max(10080),
  instructions: zInstructions,
  recipeItems: z.array(z.object({
    id: zId.optional(),
    foodItemId: zIdWithMessage("Ingredient is required"),
    quantity: z.number().nonnegative(),
    details: z.string()
  })).max(200)
})
export type zCreateRecipeType = z.infer<typeof zCreateRecipe>
export const zRecipe = zCreateRecipe.merge(zObjId)
export type zRecipeType = z.infer<typeof zRecipe>


export const zUpsertMeal = z.object({
  id: zId.optional(),
  recipeId: zIdWithMessage("Recipe is required"),
  servings: z.number().int().min(1).max(20),
  datetime: z.date(),
})
export type zUpsertMealType = z.infer<typeof zUpsertMeal>

export const zJoinGroup = z.object({
  groupCode: z.string().trim().uuid({ message: "Paste the complete invitation code." }),
});
export type zJoinGroupType = z.infer<typeof zJoinGroup>

export const zUpsertGroup = z.object({
  starterLocale: z.enum(["en", "de"]).optional(),
  id: zId.optional(),
  name: z.string().trim().min(3, { message: "Use at least 3 characters for the household name." }).max(30, { message: "Use at most 30 characters for the household name." }),
  description: z.string().optional(),
  timeZone: z.string().refine(isValidTimeZone, "Choose a valid IANA time zone, such as Europe/Berlin.").optional(),
});
export type zUpsertGroupType = z.infer<typeof zUpsertGroup>

export const zAddBoughtItem = z.object({
  recipeItemId: zId,
  mealId: zId,
})
export type zAddBoughtItemType = z.infer<typeof zAddBoughtItem>

const e164Regex = /^\+(?:[0-9]){6,14}[0-9]$/;
export const zUpdateUser = z.object({
  name: z.string().trim().min(1, { message: "Name is required" }).max(191),
  phoneNumber: z.union([z.string().regex(e164Regex, { message: "Use an international phone number, such as +4911111111." }), z.literal(""), z.null()]).optional(),
  remindersEnabled: z.boolean().optional(),
})
export type zUpdateUserType = z.infer<typeof zUpdateUser>

export const zUpsertCustomListItem = z.object({
  id: zId.optional(),
  name: z.string().trim().min(1, { message: "Name required" }).max(191),
  details: z.string().optional(),
  quantity: z.number().positive("Quantity must be greater than zero.").optional(),
  unit: z.string().optional(),
  categoryId: z.string()
    .cuid().nullish()
    // .transform(val => val === "" ? undefined : val)
});
export type zUpsertCustomListItemType = z.infer<typeof zUpsertCustomListItem>

export const zAddRecipeComment = z.object({
  recipeId: zId,
  comment: z.string().trim().min(1, { message: "Comment is required" }).max(10_000),
})
export type zAddRecipeCommentType = z.infer<typeof zAddRecipeComment>

export const createCategory = z.object({
  name: z.string().trim().min(1, { message: "Name is required" }).max(191),
  description: z.string().nullish()
})
export type zCreateCategoryType = z.infer<typeof createCategory>
