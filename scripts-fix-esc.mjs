import fs from "node:fs";
const p = "D:/zcode/copylane/src/report.ts";
const lines = fs.readFileSync(p, "utf8").split("\n");
const i = lines.findIndex((l) => l.includes("function esc("));
let j = i + 1;
while (j < lines.length && lines[j] !== "}") j++;
const amp = String.fromCharCode(38);
const body = [
  "function esc(s: string): string {",
  "  return s",
  "    .replace(/" + amp + "/g, " + JSON.stringify(amp + "amp;") + ")",
  "    .replace(/</g, " + JSON.stringify("<") + ")",
  "    .replace(/>/g, " + JSON.stringify(">") + ")",
  "    .replace(/\"/g, " + JSON.stringify(""") + ");",
  "}",
];
lines.splice(i, j - i + 1, ...body);
fs.writeFileSync(p, lines.join("\n"));
console.log("esc fixed");
