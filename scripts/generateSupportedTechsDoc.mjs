import fs from 'node:fs';
import { TECH_CATALOG } from './techCatalog.mjs';

const entries = Object.entries(TECH_CATALOG);
const sorted = [...entries].sort((a, b) => a[1].label.localeCompare(b[1].label));

let md = '# Supported Technologies & Filetypes Catalog\n\n';
md += `Node Grove features an integrated recognition catalog of **${entries.length} technologies**, frameworks, libraries, runtime environments, languages, and file formats.\n\n`;
md += 'Every detected technology automatically receives:\n';
md += '- **Extruded 3D Geometry**: Authentically vector-extruded from brand SVGs with custom materials and theme colors.\n';
md += '- **2D Vector Icon**: Crisp vector rendering in the D3.js 2D mode.\n';
md += '- **Multi-Vector Recognition**: Matching via package dependencies in `package.json`, configuration filenames, file extensions, and folder naming conventions.\n\n';

md += '## Quick Summary\n\n';
md += '| Metric | Count |\n';
md += '| :--- | :--- |\n';
md += `| **Total Supported Technologies** | **${entries.length}** |\n`;

let pkgsCount = 0;
let filesCount = 0;
let extsCount = 0;
let foldersCount = 0;

for (const [, t] of entries) {
  if (t.packages) pkgsCount += t.packages.length;
  if (t.fileNames) filesCount += t.fileNames.length;
  if (t.fileExtensions) extsCount += t.fileExtensions.length;
  if (t.folderNames) foldersCount += t.folderNames.length;
}

md += `| **Recognized Package Identifiers** | ${pkgsCount} |\n`;
md += `| **Recognized Configuration Files** | ${filesCount} |\n`;
md += `| **Recognized File Extensions** | ${extsCount} |\n`;
md += `| **Recognized Folder Conventions** | ${foldersCount} |\n\n`;

md += '## Full Technology Index\n\n';
md += '| Technology | Key | Theme Color | Recognized Extensions | Recognized Config Files | Recognized Packages / Folders |\n';
md += '| :--- | :--- | :--- | :--- | :--- | :--- |\n';

for (const [key, t] of sorted) {
  const exts = (t.fileExtensions || []).map(e => `\`.${e}\``).join(', ') || '—';
  const files = (t.fileNames || []).map(f => `\`${f}\``).join(', ') || '—';
  const pkgs = [
    ...(t.packages || []).map(p => `\`${p}\``),
    ...(t.folderNames || []).map(f => `\`${f}/\``),
  ].slice(0, 4).join(', ') + (((t.packages?.length || 0) + (t.folderNames?.length || 0) > 4) ? ' *+more*' : '') || '—';

  const colorBadge = `\`${t.color}\``;
  md += `| **${t.label}** | \`${key}\` | ${colorBadge} | ${exts} | ${files} | ${pkgs} |\n`;
}

fs.writeFileSync('docs/SUPPORTED_TECHS.md', md);
console.log(`Generated docs/SUPPORTED_TECHS.md for ${entries.length} technologies.`);

