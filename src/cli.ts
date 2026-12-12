import { resolve } from "node:path";
import { scan } from "./scan.ts";

const root = resolve(process.argv[2] ?? ".");
const gb = (bytes: number) => `${(bytes / 1e9).toFixed(2)} GB`;

const report = await scan(root);
const reclaimable = report.rebuildable.reduce((sum, folder) => sum + folder.size, 0);

console.log(`${root}: ${gb(report.total)} in total, ${gb(reclaimable)} rebuildable\n`);
for (const folder of report.rebuildable.slice(0, 15)) console.log(`${gb(folder.size).padStart(10)}  ${folder.path}`);

console.log(`\n${report.duplicates.length} groups of identical files`);
for (const group of report.duplicates.slice(0, 10)) console.log("  " + group.join("\n  = "));

if (report.skipped) console.log(`\n${report.skipped} entries could not be read`);
console.log("\nNothing was deleted. Review the list before removing anything.");
