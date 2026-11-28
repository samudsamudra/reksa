const assert = require("node:assert/strict");
const { readFile } = require("node:fs/promises");
const { chromium } = require("playwright-core");

async function run() {
  const browser = await chromium.launch({ executablePath: process.env.REKSA_BROWSER });
  try {
    const sender = await browser.newPage();
    const source = Buffer.from("synthetic secure share browser fixture");
    const upload = sender.waitForRequest((request) => request.url() === "http://127.0.0.1:8080/v1/shares" && request.method() === "POST");
    await sender.goto("http://127.0.0.1:3000/share");
    await sender.getByLabel("File (up to 16 MiB)").setInputFiles({ name: "fixture.txt", mimeType: "text/plain", buffer: source });
    await sender.getByRole("button", { name: "Create share link" }).click();
    const uploadBody = (await upload).postDataBuffer();
    assert.equal(uploadBody.subarray(0, 8).toString(), "RKSASH01");
    assert.equal(uploadBody.includes(source), false);
    const link = sender.getByLabel("Share link");
    await link.waitFor();
    const url = new URL(await link.inputValue());
    const secrets = new URLSearchParams(url.hash.slice(1));

    const recipient = await browser.newPage();
    const request = recipient.waitForRequest((entry) => entry.url().endsWith("/download") && entry.method() === "POST");
    await recipient.goto(url.href);
    await recipient.getByRole("button", { name: "Retrieve and decrypt" }).click();
    const redemption = await request;
    assert.equal(await redemption.headerValue("authorization"), `Bearer ${secrets.get("token")}`);
    assert.equal(redemption.url().includes(secrets.get("key")), false);
    assert.equal(redemption.postData(), null);
    const saved = recipient.waitForEvent("download");
    await recipient.getByRole("link", { name: "Download decrypted file" }).click();
    assert.deepEqual(await readFile(await (await saved).path()), source);

    await sender.getByRole("button", { name: "Revoke share" }).click();
    await sender.getByText("Share revoked.").waitFor();
    await recipient.reload();
    await recipient.getByRole("button", { name: "Retrieve and decrypt" }).click();
    await recipient.getByText("This share is unavailable, expired, revoked, or out of downloads.").waitFor();
    console.log("Secure Share browser test passed: encrypted upload, local decryption and revocation.");
  } finally {
    await browser.close();
  }
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
