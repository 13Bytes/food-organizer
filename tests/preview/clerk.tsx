export const useAuth = () => ({
  userId: "preview-user",
  isLoaded: true,
  sessionClaims: { metadata: { groupId: "preview-group" } },
})
export const useUser = () => ({
  user: { id: "preview-user", fullName: "Alex Example" },
  isLoaded: true,
})
