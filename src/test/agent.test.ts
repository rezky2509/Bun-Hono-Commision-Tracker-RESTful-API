import { describe, it, expect, beforeAll, beforeEach, afterAll, afterEach } from "bun:test";
import { signInTest, bearerHeaders, signOutTest} from "./helper/auth";
import app from "../index";

const BASE = "http://localhost:3060/api/v1";

let token:string;

describe("GET /agents", () => {
  it("returns 401 when no session is provided", async () => {
    const res = await app.fetch(new Request(`${BASE}/agents`));
    expect(res.status).toBe(401);
  });

  it("returns 401 for an invalid bearer token", async () => {
    const res = await app.fetch(
      new Request(`${BASE}/agents`, {
        headers: { Authorization: "Bearer invalid-token" },
      })
    );
    expect(res.status).toBe(401);
  });

  it("returns the agent list for a signed-in user", async () => {
    const authHeaders = await signInTest()
    const response = await app.fetch(new Request(`${BASE}/agents`,{method: 'GET',headers: authHeaders}))
    expect(response.status).toBe(200);
    const body = await response.json();
    // The result is the wrap of the array within the object
    console.log(Array.isArray(body.result))
    expect(Array.isArray(body.result)).toBe(true);
  });

  afterEach(async()=>{
    const authHeaders = await signInTest()
    await signOutTest(authHeaders)
  })
});