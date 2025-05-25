import { group } from "console";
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
  name: z.string().min(1, { message: "Name is required" }),
  details: z.string().optional(),
  description: z.string().optional(),
  unit: z.string(),
  multiples: z.number().positive(),
  shoppingIgnore: z.boolean().default(false).optional(),
  categoryId: zId.nullish()
});
export type zFoodItemType = z.infer<typeof zFoodItem>

export const zCreateRecipe = z.object({
  name: z.string().min(3, { message: "Name is required" }),
  description: z.string(),
  servings: z.number().multipleOf(1).min(1, { message: "Number of servings must be at least one" }),
  totalTimeMin: z.number().nonnegative(),
  instructions: z.string(),
  recipeItems: z.array(z.object({
    foodItemId: zIdWithMessage("Ingredient is required"),
    quantity: z.number().nonnegative(),
    details: z.string()
  }))
})
export type zCreateRecipeType = z.infer<typeof zCreateRecipe>
export const zRecipe = zCreateRecipe.merge(zObjId)
export type zRecipeType = z.infer<typeof zRecipe>


export const zUpsertMeal = z.object({
  id: zId.optional(),
  recipeId: zIdWithMessage("Recipe is required"),
  servings: z.number().min(1).max(20),
  datetime: z.coerce.date(),
})
export type zUpsertMealType = z.infer<typeof zUpsertMeal>

export const zJoinGroup = z.object({
  groupCode: z.string().uuid({ message: "Group code is incorrect" }),
});
export type zJoinGroupType = z.infer<typeof zJoinGroup>

export const zUpsertGroup = z.object({
  id: zId.optional(),
  name: z.string().min(3, { message: "Group name is required" }).max(30, { message: "Group name must be at most 30 characters" }),
  description: z.string().optional(),
});
export type zUpsertGroupType = z.infer<typeof zUpsertGroup>

export const zAddBoughtItem = z.object({
  recipeItemId: zId,
  mealId: zId,
})
export type zAddBoughtItemType = z.infer<typeof zAddBoughtItem>

const e164Regex = /^\+(?:[0-9]){6,14}[0-9]$/;
export const zUpdateUser = z.object({
  name: z.string().min(1, { message: "Name is required" }),
  phoneNumber: z.string().regex(e164Regex, { message: "Phone number must be a valid number like +4911111111" }).optional(),
})
export type zUpdateUserType = z.infer<typeof zUpdateUser>

export const zUpsertCustomListItem = z.object({
  id: zId.optional(),
  name: z.string().min(3, { message: "Name required" }),
  details: z.string().optional(),
  quantity: z.number().positive("How do you want to buy a negative amount?").optional(),
  unit: z.string().optional(),
  categoryId: z.string()
    .cuid().nullish()
    // .transform(val => val === "" ? undefined : val)
});
export type zUpsertCustomListItemType = z.infer<typeof zUpsertCustomListItem>

export const zAddRecipeComment = z.object({
  recipeId: zId,
  comment: z.string().min(1, { message: "Comment is required" }),
})
export type zAddRecipeCommentType = z.infer<typeof zAddRecipeComment>

export const createCategory = z.object({
  name: z.string().min(1, { message: "Name is required" }),
  description: z.string().nullish()
})
export type zCreateCategoryType = z.infer<typeof createCategory>