"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const { requireSameOrigin } = require("../lib/http");

test("accepts the request host when SITE_ORIGIN is a different canonical alias", () => {
  const previous = process.env.SITE_ORIGIN;
  process.env.SITE_ORIGIN = "https://www.twitrainings.com";

  try {
    assert.doesNotThrow(() => requireSameOrigin({
      headers: {
        origin: "https://twitrainings.com",
        "x-forwarded-host": "twitrainings.com",
        "x-forwarded-proto": "https",
      },
    }));
  } finally {
    if (previous === undefined) delete process.env.SITE_ORIGIN;
    else process.env.SITE_ORIGIN = previous;
  }
});

test("rejects an unrelated request origin", () => {
  const previous = process.env.SITE_ORIGIN;
  process.env.SITE_ORIGIN = "https://www.twitrainings.com";

  try {
    assert.throws(
      () => requireSameOrigin({
        headers: {
          origin: "https://attacker.example",
          "x-forwarded-host": "twitrainings.com",
          "x-forwarded-proto": "https",
        },
      }),
      /Request origin is not allowed/,
    );
  } finally {
    if (previous === undefined) delete process.env.SITE_ORIGIN;
    else process.env.SITE_ORIGIN = previous;
  }
});
