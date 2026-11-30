import { cp, mkdir, readFile, writeFile } from "node:fs/promises";

const source = new URL("./site/", import.meta.url);
const output = new URL("./_site/", import.meta.url);
const key = process.env.DRIVE_BROWSER_KEY?.trim();
if (!key || !/^[A-Za-z0-9_-]+$/.test(key)) {
  throw new Error("Set a valid DRIVE_BROWSER_KEY in the test repository's Actions secrets.");
}

const placeholder = 'export const browserKey = "";';
const config = await readFile(new URL("config.js", source), "utf8");
if (!config.includes(placeholder)) throw new Error("The source must contain an empty browser key.");

await mkdir(output, { recursive: true });
for (const name of ["index.html", "style.css", "app.js", "tab-control.js", "drive.js", "player.js", "themes.json", "backgrounds", "nfc-tabs", "design-lab"]) {
  await cp(new URL(name, source), new URL(name, output), { recursive: name === "backgrounds" || name === "nfc-tabs" || name === "design-lab" });
}
await writeFile(new URL("config.js", output), config.replace(placeholder, `export const browserKey = ${JSON.stringify(key)};`));

const integration = new URL("integration/", output);
await cp(new URL("integration/", source), integration, { recursive: true });
await cp(new URL("backgrounds/", source), new URL("backgrounds/", integration), { recursive: true });
await cp(new URL("config.js", output), new URL("config.js", integration));
