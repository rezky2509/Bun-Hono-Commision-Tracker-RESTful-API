import { auth } from "../../utils/auth";

let bearerToken: string | null = null;

// Temporary Test user
const TEST_USER = {
    email: "itikterbang@gmail.com",
    password: "123456789"
}
const COOKIE_NAME = "better-auth.session_token";


export type AuthHeaders = Record<string, string>;

/**
 * Record<K, V>
 *
 * Built-in TypeScript utility type: an object whose keys are of type K
 * and whose values are of type V.
 * It basically give you flexibility to return an object as key and value pair without enforcing you 
 * to write the fixed key name. 
 *
 *   Record<string, string>  ===  { [key: string]: string }
 *
 * What it does:
 * - Accepts any key name (open-ended keys).
 * - Every value must match V (here, string). null and numbers are rejected.
 * - Assignable to HeadersInit, so it works with fetch and new Request.
 *
 * Limitations:
 * - TypeScript does not know which keys exist. A missing key still
 *   has type string, so reading headers["Cookie"] compiles even if it
 *   is undefined at runtime.
 * - Does not enforce required keys when building the object.
 *
 * Mitigations:
 * - Enable "noUncheckedIndexedAccess": true in tsconfig.json so reads
 *   are typed string | undefined.
 * - For required keys, use a named interface with an index signature:
 *
 *     interface AuthHeaders {
 *       Authorization: string;
 *       Cookie: string;
 *       [key: string]: string;
 *     }
 *
 * Use Record when the set of keys is open-ended.
 * Use the named interface when specific keys must always be present.

 */

let cached: AuthHeaders | null = null;

export async function signInTest(): Promise<AuthHeaders> {
  const { headers } = await auth.api.signInEmail({
    body: TEST_USER,
    returnHeaders: true,
  });
  const cookie = headers
    .getSetCookie()
    .find((c) => c.startsWith(`${COOKIE_NAME}=`));
  if (!cookie) throw new Error("Sign-in returned no session cookie");

  const pair = cookie.split(";")[0]; // "better-auth.session_token=..."
  const token = decodeURIComponent(pair.slice(COOKIE_NAME.length + 1));

  // const raw = cookie.slice(COOKIE_NAME.length + 1).split(";")[0];
  cached = {
    Authorization: `Bearer ${token}`,
    Cookie: pair,
  };

  return cached
}

export function bearerHeaders(token: string): Record<string, string> {
  return { 
    Authorization: `Bearer ${token}` 
  };
}

export async function signOutTest(authHeaders: AuthHeaders): Promise<void> {
  await auth.api.signOut({
    headers: new Headers(authHeaders),
  });
}