import fs from "fs";
import path from "path";

const root = process.cwd();
const standaloneSrc = path.join(root, ".next", "standalone");
const staticSrc = path.join(root, ".next", "static");
const publicSrc = path.join(root, "public");
const pgliteSrc = path.join(root, "data", "pglite");

const outDir = path.join(root, "desktop-build");
const standaloneDest = path.join(outDir, "standalone");
const seedDest = path.join(outDir, "seed-pglite");

if (!fs.existsSync(standaloneSrc)) {
  console.error("ERROR: .next/standalone tidak ditemukan. Jalankan `npm run build` terlebih dahulu.");
  process.exit(1);
}

console.log("Membersihkan desktop-build...");
fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(standaloneDest, { recursive: true });

console.log("Menyalin .next/standalone...");
fs.cpSync(standaloneSrc, standaloneDest, { recursive: true });

// Hapus file .env / .env.local dari standalone agar tidak membawa config cloud ke mode offline
for (const envFile of [".env", ".env.local", ".env.production", "Supabase Passwor.txt"]) {
  const p = path.join(standaloneDest, envFile);
  if (fs.existsSync(p)) fs.rmSync(p, { force: true });
}

if (fs.existsSync(staticSrc)) {
  console.log("Menyalin .next/static...");
  const staticDest = path.join(standaloneDest, ".next", "static");
  fs.mkdirSync(staticDest, { recursive: true });
  fs.cpSync(staticSrc, staticDest, { recursive: true });
}

if (fs.existsSync(publicSrc)) {
  console.log("Menyalin public...");
  fs.cpSync(publicSrc, path.join(standaloneDest, "public"), { recursive: true });
}

if (fs.existsSync(pgliteSrc)) {
  console.log("Menyalin seed database PGlite...");
  fs.cpSync(pgliteSrc, seedDest, { recursive: true });
}

console.log("desktop-build siap!");
