const assert = require("node:assert/strict");
const { chromium } = require("playwright-core");

async function run() {
  const browser = await chromium.launch({ executablePath: process.env.REKSA_BROWSER });
  try {
    const origin = process.env.REKSA_TEST_ORIGIN ?? "http://127.0.0.1:3425";
    const page = await browser.newPage();
    await page.goto(origin + "/tools/exif");
    await page.getByLabel("File (up to 16 MiB)", { exact: true }).setInputFiles({
      name: "download.unknown", mimeType: "application/octet-stream", buffer: Buffer.from("%PDF-1.7"),
    });
    await page.getByRole("button", { name: "Inspect file" }).click();
    await page.getByText("PDF", { exact: true }).waitFor();
    await page.getByText("25 50 44 46 2d 31 2e 37", { exact: true }).waitFor();

    const target = "https://raw.githubusercontent.com/samudsamudra/reksa/main/README.md";
    const context = page.context();
    const outbound = [];
    context.on("request", (request) => {
      if (request.url().startsWith("https://")) outbound.push(request);
    });
    await page.goto(origin + "/tools/download-link");
    await page.getByLabel("HTTP or HTTPS download URL").fill(target);
    await page.getByRole("button", { name: "Review destination" }).click();
    const link = page.getByRole("link", { name: "Open download link in a new tab" });
    assert.equal(await link.getAttribute("href"), target);
    assert.deepEqual(outbound, []);
    const response = context.waitForEvent("response", (entry) => entry.url() === target);
    await link.click();
    const opened = await response;
    assert.equal(opened.status(), 200);
    assert.equal((await opened.request().allHeaders()).referer, undefined);
    console.log("Browser verified extension-independent inspection and public download navigation without a referrer.");
  } finally {
    await browser.close();
  }
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
