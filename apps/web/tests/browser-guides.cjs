const assert = require("node:assert/strict");
const { chromium } = require("playwright-core");

const routes = [
  "/tools/redact", "/tools/url-cleaner", "/tools/jpeg-privacy", "/tools/file-encryption",
  "/tools/checksum", "/tools/secret-scanner", "/share", "/share/00000000-0000-0000-0000-000000000000",
];

async function run() {
  const browser = await chromium.launch({ executablePath: process.env.REKSA_BROWSER });
  try {
    const origin = process.env.REKSA_TEST_ORIGIN ?? "http://127.0.0.1:3422";
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    for (const route of routes) {
      await page.goto(origin + route);
      const guide = page.getByRole("complementary");
      if (route === routes[0]) {
        await guide.getByRole("heading", { name: "Tool guide" }).waitFor();
        await guide.getByRole("button", { name: "Indonesia" }).click();
      }
      await guide.getByRole("heading", { name: "Panduan alat" }).waitFor();
      assert.equal(await guide.getByRole("button", { name: "Indonesia" }).getAttribute("aria-pressed"), "true");
      const workspace = await page.locator(".tool-workspace").boundingBox();
      const panel = await guide.boundingBox();
      assert.ok(panel.x >= workspace.x + workspace.width);
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(origin + routes[0]);
    const guide = page.getByRole("complementary");
    await guide.getByRole("button", { name: "English" }).click();
    await guide.getByRole("heading", { name: "Tool guide" }).waitFor();
    const workspace = await page.locator(".tool-workspace").boundingBox();
    const panel = await guide.boundingBox();
    assert.ok(panel.y >= workspace.y + workspace.height);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    console.log("Bilingual guides passed on all eight routes and stacked correctly on mobile.");
  } finally {
    await browser.close();
  }
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
