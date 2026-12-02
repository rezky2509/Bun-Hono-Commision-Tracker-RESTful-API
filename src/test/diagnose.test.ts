import { it, expect } from "bun:test";
import { auth } from "../utils/auth";
import { signInTest } from "../test/helper/auth";

it("diagnoses the session", async () => {
  const headers = await signInTest();

  expect(headers).not.toBeNull();
});