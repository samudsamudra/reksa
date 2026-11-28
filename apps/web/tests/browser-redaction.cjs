const assert = require("node:assert/strict");
const { readFile } = require("node:fs/promises");
const { chromium } = require("playwright-core");

async function run() {
  const origin = new URL(process.env.REKSA_TEST_ORIGIN ?? "http://127.0.0.1:3417");
  const browser = await chromium.launch({ executablePath: process.env.REKSA_BROWSER });
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
    const external = [];
    page.on("request", (request) => {
      if (new URL(request.url()).origin !== origin.origin) external.push(request.url());
    });
    const response = await page.goto(new URL("/tools/redact", origin).href);
    assert.equal(response.headers()["referrer-policy"], "no-referrer");
    assert.equal(response.headers()["x-content-type-options"], "nosniff");

    const source = await page.evaluate(() => {
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 32;
      const context = canvas.getContext("2d");
      context.fillStyle = "#ff0000";
      context.fillRect(0, 0, 32, 32);
      return canvas.toDataURL().split(",")[1];
    });
    await page.getByLabel("PNG image (up to 16 MiB)", { exact: true }).setInputFiles({
      name: "fixture.png", mimeType: "image/png", buffer: Buffer.from(source, "base64"),
    });
    for (const [field, value] of Object.entries({ x: "0", y: "0", width: "1", height: "1" })) {
      await page.locator(`input[name="${field}"]`).fill(value);
    }
    await page.getByRole("button", { name: "Add redaction" }).click();
    const canvas = page.getByRole("img", { name: "Image preview with applied redactions" });
    const bounds = await canvas.boundingBox();
    await page.mouse.move(bounds.x + 2, bounds.y + 2);
    await page.mouse.down();
    await page.mouse.move(bounds.x + 10, bounds.y + 10);
    await page.mouse.up();
    await page.getByRole("button", { name: "Export PNG" }).click();
    await page.getByRole("link", { name: "Download redacted PNG" }).waitFor();
    await page.getByRole("button", { name: "Remove area 1", exact: true }).click();
    assert.equal(await page.getByRole("link", { name: "Download redacted PNG" }).count(), 0);
    await page.getByRole("button", { name: "Remove area 2", exact: true }).waitFor();
    await page.getByRole("button", { name: "Export PNG" }).click();
    const downloadEvent = page.waitForEvent("download");
    await page.getByRole("link", { name: "Download redacted PNG" }).click();
    const path = await (await downloadEvent).path();
    const bytes = (await readFile(path)).toString("base64");
    const pixels = await page.evaluate(async (encoded) => {
      const image = new Image();
      image.src = `data:image/png;base64,${encoded}`;
      await image.decode();
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 32;
      const context = canvas.getContext("2d");
      context.drawImage(image, 0, 0);
      return [ ...context.getImageData(0, 0, 1, 1).data, ...context.getImageData(2, 2, 1, 1).data, ...context.getImageData(11, 2, 1, 1).data ];
    }, bytes);
    assert.deepEqual(pixels, [255, 0, 0, 255, 0, 0, 0, 255, 255, 0, 0, 255]);
    assert.deepEqual(external, []);
    console.log("Redaction browser test passed: flattened pixels, headers, and local processing.");
  } finally {
    await browser.close();
  }
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
