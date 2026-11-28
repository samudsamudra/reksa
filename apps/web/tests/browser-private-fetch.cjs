const assert = require("node:assert/strict");
const { readFile } = require("node:fs/promises");
const { chromium } = require("playwright-core");

async function run() {
  const browser = await chromium.launch({ executablePath: process.env.REKSA_BROWSER });
  try {
    const target = "https://raw.githubusercontent.com/samudsamudra/reksa/main/README.md";
    const context = await browser.newContext();
    await context.addCookies([{ name: "reksa_test_cookie", value: "synthetic", url: target, sameSite: "None", secure: true }]);
    const page = await context.newPage();
    await page.goto((process.env.REKSA_TEST_ORIGIN ?? "http://127.0.0.1:3426") + "/tools/download-link");
    await page.getByLabel("HTTP or HTTPS download URL").fill(target);
    await page.getByRole("button", { name: "Review destination" }).click();
    const response = page.waitForResponse(target);
    await page.getByRole("button", { name: "Download without cookies" }).click();
    const result = await response;
    assert.equal(result.status(), 200);
    const headers = await result.request().allHeaders();
    for (const header of ["referer", "cookie", "authorization"]) assert.equal(headers[header], undefined);
    const saving = page.waitForEvent("download");
    await page.getByRole("link", { name: "Save file" }).click();
    const saved = await saving;
    assert.deepEqual(await readFile(await saved.path()), await result.body());
    console.log("Public HTTPS file saved byte-for-byte without Cookie, Referer or Authorization.");
  } finally {
    await browser.close();
  }
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
