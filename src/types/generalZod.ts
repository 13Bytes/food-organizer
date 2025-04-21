import { z } from "zod";

export const zId = z.string().cuid();
export const zIdWithMessage = (message: string) => z.string().cuid({message});
export type zIdType = z.infer<typeof zId>
export const zObjId = z.object({ id: zId });
