import type { DefaultSession } from "next-auth";

declare module "next-auth" {
  interface User {
    sessionVersion?: number;
  }

  interface Session {
    user: {
      id: string;
      /** Absent des sessions ouvertes avant son ajout. */
      sessionVersion?: number;
    } & DefaultSession["user"];
  }
}
