import { clerkMiddleware } from "@clerk/nextjs/server";

// Attaches the Clerk session to each request. This is not the security
// boundary: authorization is enforced inside the Convex functions.
export default clerkMiddleware();

export const config = {
  matcher: [
    // Everything except Next.js internals and static files.
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};
