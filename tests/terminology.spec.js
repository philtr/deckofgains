const { test, expect } = require("@playwright/test");
const { readFileSync } = require("node:fs");
const path = require("node:path");

test("both F3 shortcuts serve the app on Netlify", () => {
  const config = readFileSync(path.resolve(__dirname, "../netlify.toml"), "utf8");
  for (const alias of ["F3", "f3"]) {
    expect(config).toMatch(new RegExp(`\\[\\[redirects\\]\\]\\s+from\\s*=\\s*"/${alias}"\\s+to\\s*=\\s*"/index\\.html"\\s+status\\s*=\\s*200`));
  }
});

test("wording uses F3 overrides, standard fallbacks, and named parameters", async () => {
  // Load the browser module as ESM inside the CommonJS test runner.
  const source = readFileSync(
    path.resolve(__dirname, "../scripts/terminology.js"),
  ).toString("base64");
  const { text } = await import(`data:text/javascript;base64,${source}`);
  expect(text("exercise.diamonds", "f3")).toBe("Merkins");
  expect(text("exercise.clubs", "f3")).toBe("Big Boy Sit-ups");
  expect(text("drawCards", "f3")).toBe("Draw Cards");
  expect(text("exercise.diamonds", "unknown")).toBe("Pushups");
  expect(text("roundFinite", "f3", { round: 2, total: 12 })).toBe("Round 2 of 12");
  expect(text("drawCountdown", "f3", {
    label: "Draw Cards", minutes: 2, seconds: "05",
  })).toBe("Draw Cards (2:05)");
  expect(text("feedbackSkip", "f3")).toBe("Skip, and start a new beatdown");
});
