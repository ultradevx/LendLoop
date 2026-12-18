// Clerk test accounts only work with development keys
export const DEMO =
  process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY?.startsWith("pk_test_")
    ? { email: "neighbor+clerk_test@example.com", code: "424242" }
    : null;
