/* Runs in the Cloudflare build, just before the app goes live (see [build] in cloudflare/business-desk/wrangler.toml).
   Joins the scripts and styles named in web/index.html into one small file each, named after its own content, and gives
   sw.js the list of files to keep on the device. The source files stay as they are; without this step the site still works. */
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const web = join(dirname(dirname(fileURLToPath(import.meta.url))), "web");
const read = f => readFileSync(join(web, f), "utf8");
const hash = s => createHash("sha256").update(s).digest("hex").slice(0, 10);
let html = read("index.html");
if (/\/a\/desk\./.test(html)) { console.log("Already built"); process.exit(0); }

const tags = re => [...html.matchAll(re)].map(m => [m[0], m[1]]);
const scripts = tags(/ *<script src="\/([\w-]+\.js)[^"]*" defer><\/script>\n/g), styles = tags(/ *<link rel="stylesheet" href="\/([\w-]+\.css)[^"]*">\n/g);
if (scripts.length < 10 || styles.length < 3) throw new Error("index.html does not list the scripts and styles as expected");

const small = (text, kind) => {
  try {
    const out = execFileSync("npx", ["--yes", "esbuild@0.28.2", "--minify", "--target=es2022,safari16", `--loader=${kind}`, "--log-level=error"], { input: text, encoding: "utf8", maxBuffer: 1 << 26, timeout: 120000, stdio: ["pipe", "pipe", "inherit"] });
    if (out.length > text.length / 3) return out;
  } catch (e) { console.warn("Could not shrink the", kind, "- the full size is used:", e.message.split("\n")[0]); }
  return text;
};
const js = small(scripts.map(([, f]) => read(f)).join("\n;\n"), "js"), css = small(styles.map(([, f]) => read(f)).join("\n"), "css");
const jsName = `/a/desk.${hash(js)}.js`, cssName = `/a/desk.${hash(css)}.css`;
rmSync(join(web, "a"), { recursive: true, force: true });
mkdirSync(join(web, "a"));
writeFileSync(join(web, jsName), js);
writeFileSync(join(web, cssName), css);

// If a file was not there yet in the first seconds after an update, fetch it again and start over once.
const again = `onerror="if(!sessionStorage.again){sessionStorage.again=1;fetch(this.src||this.href,{cache:'reload'}).finally(()=>location.reload())}"`;
scripts.forEach(([tag], i) => { html = html.replace(tag, i ? "" : `  <script src="${jsName}" defer ${again}></script>\n`); });
styles.forEach(([tag], i) => { html = html.replace(tag, i ? "" : `  <link rel="stylesheet" href="${cssName}" ${again}>\n`); });
const version = hash(html + read("sw.js"));
html = html.replace("<head>", `<head>\n  <meta name="version" content="${version}">`);
const files = ["/", jsName, cssName, "/fonts/geist.woff2", "/logo.webp", "/icon.png", "/app.webmanifest"].filter(f => f === "/" || existsSync(join(web, f)));
const sw = read("sw.js").replace("const SHELL=null;", () => `const SHELL=${JSON.stringify({ v: version, files })};`);
if (!sw.includes(version)) throw new Error("sw.js has no place for the file list");
writeFileSync(join(web, "index.html"), html);
writeFileSync(join(web, "sw.js"), sw);
console.log(`Built ${version}: ${jsName} ${(js.length / 1024).toFixed(0)} KB, ${cssName} ${(css.length / 1024).toFixed(0)} KB`);
