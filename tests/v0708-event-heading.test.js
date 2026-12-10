import {describe,it,expect} from "vitest";
import {readFileSync} from "node:fs";
describe("Encabezado EVENTO centrado en el PDF",()=>{
 it.each(["src/services/pdf.js","src/legacy/editor.js"])("centra solo el encabezado en %s",path=>{
 const source=readFileSync(path,"utf8");
 expect(source).toContain('drawText(c, "EVENTO", xs[1] + widths[1] / 2, y + 3.7, sizes.activity, "bold", "center", "#000", p)');
 expect(source).toContain('styled(c, r.activityLines.slice(1), xs[1] + 1.5, y + 3.7 + 3.38');
 });
});
