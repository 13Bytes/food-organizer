import { group } from "console";
import {z} from "zod"
import {zId} from "~/types/generalZod"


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
    name: z.string(),
    details: z.string().optional(),
    description: z.string().optional(),
    unit: z.string(),
    multiples: z.number().default(0),
  });
export type zFoodItemType = z.infer<typeof zFoodItem>