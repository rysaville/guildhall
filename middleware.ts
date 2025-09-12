export { auth as middleware } from "next-auth";

export const config = {
  matcher: ["/characters/:path*"], // require auth for character pages
};
