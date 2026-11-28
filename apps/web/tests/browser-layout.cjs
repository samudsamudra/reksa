const assert = require("node:assert/strict");
const { chromium } = require("playwright-core");

async function run() {
  const browser = await chromium.launch({ executablePath: process.env.REKSA_BROWSER });
  try {
    const origin = process.env.REKSA_TEST_ORIGIN ?? "http://127.0.0.1:3418";
    for (const width of [320, 390, 768, 1440]) {
      const page = await browser.newPage({ viewport: { width, height: 900 }, reducedMotion: "reduce" });
      await page.goto(origin);
      await page.keyboard.press("Tab");
      assert.equal(await page.locator(":focus").innerText(), "Skip to content");
      await page.keyboard.press("Enter");
      assert.equal(await page.locator(":focus").getAttribute("id"), "main");
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
      assert.equal(await page.locator(".art").evaluate((art) => getComputedStyle(art).animationName), "none");
      await page.getByRole("link", { name: "Get Started" }).click();
      assert.equal(new URL(page.url()).hash, "#tools");
      await page.getByRole("link", { name: "URL Tracking Cleaner" }).click();
      await page.getByRole("heading", { name: "URL Tracking Cleaner" }).waitFor();
      await page.close();
    }
    console.log("REKSA layout passed at 320, 390, 768, and 1440 px.");
  } finally {
    await browser.close();
  }
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
