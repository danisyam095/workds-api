import { describe, it } from "node:test";
import assert from "node:assert/strict";
import app from "../src/app";

describe("HTTP runtime smoke tests", () => {
  it("serves the service root", async () => {
    const response = await app.request("/", {}, {} as never);
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), {
      service: "workds-api",
      version: "v1",
      status: "running",
    });
  });

  it("serves liveness health without database credentials", async () => {
    const response = await app.request("/health", {}, {} as never);
    assert.equal(response.status, 200);
    const body = await response.json() as { success: boolean; data: { status: string; service: string } };
    assert.equal(body.success, true);
    assert.equal(body.data.status, "ok");
    assert.equal(body.data.service, "workds-api");
  });

  it("returns the standard not-found envelope for unknown routes", async () => {
    const response = await app.request("/not-a-route", {}, {} as never);
    assert.equal(response.status, 404);
    const body = await response.json() as { success: boolean; error: { code: string } };
    assert.equal(body.success, false);
    assert.equal(body.error.code, "NOT_FOUND");
  });
});
