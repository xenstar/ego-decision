import test from "node:test";
import assert from "node:assert/strict";
import { resolveDecider } from "../decider-loop.mjs";

test("openrouter-decisions decider posts to /decisions and returns answers", async () => {
  const calls = [];
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    calls.push({ url, init });
    return {
      ok: true,
      status: 200,
      async json() {
        return {
          model: "typesafe/jev-1.16",
          usage: { input_tokens: 12, output_tokens: 2 },
          answers: { operation: { type: "choice", choice: "CLICK", confidence: 0.9 } },
        };
      },
    };
  };
  try {
    const decider = resolveDecider({
      deciderConfig: {
        kind: "openrouter-decisions",
        baseUrl: "https://openrouter.test/api/v1",
        model: "typesafe/jev-1.16",
        apiKey: "test-key",
      },
    });
    const receipt = {};
    const out = await decider.decide({
      state: "goal: click the link",
      questions: { operation: { type: "choice", criteria: { CLICK: "click it" } } },
      options: { receipt },
    });
    assert.equal(calls.length, 1);
    assert.equal(calls[0].url, "https://openrouter.test/api/v1/decisions");
    assert.equal(calls[0].init.headers.Authorization, "Bearer test-key");
    const body = JSON.parse(calls[0].init.body);
    assert.equal(body.model, "typesafe/jev-1.16");
    assert.equal(out.answers.operation.choice, "CLICK");
    assert.equal(receipt.model, "typesafe/jev-1.16");
    assert.equal(decider.kind, "openrouter-decisions");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("openrouter-decisions decider retries one transient fetch failure", async () => {
  let calls = 0;
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => {
    calls += 1;
    if (calls === 1) throw new TypeError("fetch failed");
    return {
      ok: true,
      status: 200,
      async json() {
        return { model: "typesafe/jev-1.16-20261216", answers: { operation: { type: "choice", choice: "CLICK" } } };
      },
    };
  };
  try {
    const decider = resolveDecider({
      deciderConfig: { kind: "openrouter-decisions", baseUrl: "https://openrouter.test/api/v1", apiKey: "test-key" },
    });
    const out = await decider.decide({ state: "x", questions: {} });
    assert.equal(calls, 2);
    assert.equal(out.answers.operation.choice, "CLICK");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("openrouter-decisions decider fails closed without a key", async () => {
  const decider = resolveDecider({
    deciderConfig: { kind: "openrouter-decisions", baseUrl: "https://openrouter.test/api/v1" },
  });
  await assert.rejects(
    () => decider.decide({ state: "x", questions: {} }),
    /OpenRouter API key is missing/
  );
});
