const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    for (const width of [1440, 393]) {
      const p = await browser.newPage({ viewport: { width, height: 860 } });
      p.setDefaultTimeout(6000);
      const errors = [];
      p.on("pageerror", (err) => errors.push(err.message));
      await p.goto("http://localhost:5174", { waitUntil: "networkidle" });
      const btn = (name) =>
        p.getByRole("button", { name, exact: true }).first();
      const ta = p.getByRole("textbox", { name: "Message" });
      await ta.fill("First");
      await ta.press("Shift+Enter");
      await ta.pressSequentially("Second");
      assert.equal(await ta.inputValue(), "First\nSecond");
      await ta.press("Enter");
      await p.locator("input[name=key]").fill("gsk_mock_local_only_0000");
      await p.route("**/api/connection", (r) =>
        r.fulfill({ json: { models: ["gpt-oss-20b", "gpt-oss-120b"] } }),
      );
      await btn("Test connection").click();
      await p.getByText(/Connected to Groq/).waitFor();
      await btn("Save settings").click();
      let n = 0,
        requests = [];
      await p.route("**/api/chat", async (route) => {
        requests.push(route.request().postDataJSON());
        const i = ++n;
        await new Promise((r) => setTimeout(r, 900));
        if (i === 1)
          return route.fulfill({ status: 502, json: { error: "Test outage" } });
        await route
          .fulfill({
            json: { message: { role: "assistant", content: "Reply " + i } },
          })
          .catch(() => {});
      });
      await ta.press("Enter");
      await p.locator(".thinking").waitFor();
      assert.equal(await ta.inputValue(), "");
      assert.equal(await p.locator(".bubble").textContent(), "First\nSecond");
      assert.equal(
        await p
          .locator(".thinking span")
          .first()
          .evaluate((el) => getComputedStyle(el).animationName),
        "pulse",
      );
      await btn("Retry").waitFor();
      await btn("Edit").click();
      assert.equal(await ta.inputValue(), "First\nSecond");
      await ta.press("Enter");
      await btn("Stop response").click();
      await p.getByText("Response stopped.").waitFor();
      await btn("Retry").click();
      await ta.fill("Next draft");
      await p.getByText(/^Reply /).waitFor();
      assert.equal(await ta.inputValue(), "Next draft");
      assert.equal(await p.locator(".bubble").count(), 1);
      assert.ok(requests.every((r) => r.messages.length === 1));
      await ta.press("Enter");
      await p.locator("article").nth(1).waitFor();
      assert.equal(requests.at(-1).messages.length, 3);
      assert.equal(await ta.inputValue(), "");
      assert.equal(
        await p.evaluate(() => document.body.scrollWidth <= innerWidth),
        true,
      );
      assert.deepEqual(errors, []);
      console.log(
        width,
        "PASS connection, multiline, Enter, clearing, animation, edit, stop, retry, draft preservation, follow-up",
      );
      await p.unroute("**/api/chat");
      await p.route("**/api/chat", async (route) => {
        const body = route.request().postDataJSON();
        if (body.model === "gpt-oss-20b")
          return route.fulfill({
            status: 404,
            json: { error: "Model not found", unavailable: true },
          });
        assert.equal(body.model, "gpt-oss-120b");
        assert.equal(body.messages.at(-1).content, "Model retry");
        await route.fulfill({
          json: {
            message: { role: "assistant", content: "Alternate model success" },
          },
        });
      });
      await ta.fill("Model retry");
      await ta.press("Enter");
      await btn("Retry with GPT-OSS 120B").click();
      await p.getByText("Alternate model success").waitFor();
      await btn("GPT-OSS 120B").click();
      assert.equal(
        await p
          .locator(".dropdown")
          .getByText(/Llama|GPT-OSS 20B/)
          .count(),
        0,
      );
      console.log(width, "PASS model rejection, filtering and retry");
      await p.close();
    }
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
