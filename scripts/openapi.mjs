// Memperbarui salinan kontrak API di kontrak/openapi.json dari docs/openapi.json di cabang main akses-bogor-api.
// Tes src/lib/kontrak-api.test.ts membandingkan batas dan enum web dengan salinan ini, jadi jalankan skrip ini setiap
// kali API mengubah skemanya, lalu perbaiki web sampai tesnya lulus.
//
// Pemakaian: pnpm openapi [folder akses-bogor-api]. Bawaannya ../akses-bogor-api. Skrip menjalankan `git fetch` di
// folder itu dan membaca main dari origin, bukan berkas yang sedang terbuka, supaya perubahan lokal tidak ikut.
// Salinan ditulis satu baris (JSON ringkas); sumbernya dicatat di kontrak/sumber.json.
import { execFileSync } from "node:child_process";
import { writeFile } from "node:fs/promises";
import { resolve } from "node:path";

const api = resolve(process.argv[2] ?? "../akses-bogor-api");
const git = (...args) => execFileSync("git", ["-C", api, ...args], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });

git("fetch", "--quiet", "origin", "main");
const commit = git("rev-parse", "origin/main").trim();
const date = git("show", "-s", "--format=%cs", "origin/main").trim();
const spec = JSON.parse(git("show", "origin/main:docs/openapi.json"));

await writeFile("kontrak/openapi.json", `${JSON.stringify(spec)}\n`);
await writeFile("kontrak/sumber.json", `${JSON.stringify({ repo: "al-dioooo/akses-bogor-api", path: "docs/openapi.json", commit, date }, null, 2)}\n`);
console.log(`kontrak/openapi.json diperbarui dari akses-bogor-api ${commit.slice(0, 7)} (${date}).`);
