import { z } from "zod";

export const zId = z.string()
export type zIdType = z.infer<typeof zId>