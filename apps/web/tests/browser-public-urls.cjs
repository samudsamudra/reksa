const assert = require("node:assert/strict");
const { readFile } = require("node:fs/promises");
const { chromium } = require("playwright-core");

const publicUrls = [
  "https://www.nasa.gov/",
  "https://en.wikipedia.org/wiki/Privacy",
  "https://www.mozilla.org/en-US/",
];

async function run() {
  const origin = new URL(process.env.REKSA_TEST_ORIGIN ?? "http://127.0.0.1:3421");
  const browser = await chromium.launch({ executablePath: process.env.REKSA_BROWSER });
  try {
    const page = await browser.newPage();
    const external = [];
    page.on("request", (request) => {
      if (new URL(request.url()).origin !== origin.origin) external.push(request.url());
    });
    await page.goto(new URL("/tools/url-cleaner", origin).href);
    await page.getByLabel("HTTP or HTTPS URLs").fill([
      `${publicUrls[0]}?utm_source=reksa-test`,
      `${publicUrls[1]}?utm_medium=reksa-test&fbclid=synthetic`,
      "file:///unsupported",
      `${publicUrls[2]}?gclid=synthetic`,
    ].join("\n"));
    await page.getByRole("button", { name: "Clean URLs" }).click();
    const output = page.getByLabel("Cleaned URLs", { exact: true });
    assert.equal(await output.inputValue(), publicUrls.join("\n"));
    await page.getByText("URLs processed: 3. Parameters removed: 4. Lines skipped: 1.").waitFor();
    await page.getByText("Line 3: Only HTTP and HTTPS URLs are supported.").waitFor();
    const saved = page.waitForEvent("download");
    await page.getByRole("button", { name: "Download cleaned URLs" }).click();
    const download = await saved;
    assert.equal(download.suggestedFilename(), "reksa-cleaned-urls.txt");
    assert.equal(await readFile(await download.path(), "utf8"), publicUrls.join("\n"));
    assert.deepEqual(external, []);
    console.log("Public URL browser fixtures passed. The cleaner made no external requests.");

    if (process.env.REKSA_VERIFY_EXTERNAL === "1") {
      const verifier = await browser.newPage();
      for (const url of publicUrls) {
        const response = await verifier.goto(url, { waitUntil: "domcontentloaded", timeout: 20_000 });
        assert.ok(response?.ok(), `Expected HTTP success for ${url}; got ${response?.status()}`);
        console.log(`Public navigation verified: ${url} (${response.status()})`);
      }
    }
  } finally {
    await browser.close();
  }
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
