import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const docsDirectory = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const rootIndex = args.indexOf("--mobile-root");
const check = args.includes("--check");
if (rootIndex !== -1 && (!args[rootIndex + 1] || args[rootIndex + 1].startsWith("--"))) {
  throw new Error("Indica la ruta del repositorio después de --mobile-root.");
}
const mobileRoot = rootIndex === -1
  ? path.resolve(docsDirectory, "..", "..", "app-reservas-canchas")
  : path.resolve(args[rootIndex + 1]);

function replaceOnce(content, expected, replacement, label) {
  const first = content.indexOf(expected);
  if (first === -1 || content.indexOf(expected, first + expected.length) !== -1) {
    throw new Error(`No se encontró una única referencia a ${label}; revisa la fuente antes de sincronizar.`);
  }
  return content.slice(0, first) + replacement + content.slice(first + expected.length);
}

const [mobileSource, supabaseSource] = await Promise.all([
  readFile(path.join(mobileRoot, "docs", "documentacion-tecnica.html"), "utf8"),
  readFile(path.join(mobileRoot, "supabase", "documentacion-tecnica.html"), "utf8"),
]);
const mobile = replaceOnce(
  mobileSource,
  '<a href="#alcance">Visión general</a>',
  '<a href="index.html">Documentación web</a><a href="supabase.html">Documentación Supabase</a><a href="#alcance">Visión general</a>',
  "el índice de la guía móvil",
);
let supabase = replaceOnce(
  supabaseSource,
  'href="../../canchas-web-admin/docs/index.html"',
  'href="index.html"',
  "la guía web en Supabase",
);
supabase = replaceOnce(
  supabase,
  'href="../docs/documentacion-tecnica.html"',
  'href="mobile.html"',
  "la guía móvil en Supabase",
);
supabase = replaceOnce(
  supabase,
  '<a href="#alcance">Alcance y fuentes</a>',
  '<a href="index.html">Documentación web</a><a href="mobile.html">Documentación móvil</a><a href="#alcance">Alcance y fuentes</a>',
  "el índice de la guía Supabase",
);

let differs = false;
for (const [filename, content] of [["mobile.html", mobile], ["supabase.html", supabase]]) {
  const destination = path.join(docsDirectory, filename);
  if (check) {
    const current = await readFile(destination, "utf8").catch((error) => {
      if (error.code === "ENOENT") return null;
      throw error;
    });
    if (current !== content) {
      differs = true;
      console.error(`${filename} no coincide con su fuente.`);
    } else {
      console.log(`${filename} está sincronizado.`);
    }
  } else {
    await writeFile(destination, content, "utf8");
    console.log(`${filename} actualizado.`);
  }
}
if (differs) process.exitCode = 1;
