import type { zIdType } from "./generalZod"

export { }

declare global {
  interface CustomJwtSessionClaims {
    metadata: {
      groupId?: zIdType
    }
  }
}