import { z } from "zod";

export const zId = z.string().cuid();
export type zIdType = z.infer<typeof zId>
export const zObjId = z.object({ id: zId });
