import { analiseDemo } from "./demo.ts";

// Gráfico determinístico: a mala antes (camadas empilhadas) e depois do vácuo.
export function graficoSVG(): string {
  const r = analiseDemo();
  const cores = ["#c2571b", "#2e6f6a", "#d9a441", "#7a4a2b", "#3d5a80", "#8a3324", "#5b7553", "#b08968"];
  const escala = 300 / Math.max(r.totalMB, 1);
  const partes = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="760" height="420" viewBox="0 0 760 420">`,
    `<rect width="760" height="420" fill="#f3ead8"/>`,
    `<text x="28" y="40" font-family="monospace" font-size="20" fill="#33302a">ARA 773 — a mala antes e depois do vácuo (demo)</text>`,
    `<text x="28" y="64" font-family="monospace" font-size="13" fill="#6b6252">estimativa heurística · nota ${r.nota}/100 · economia ≈ ${r.economiaMB} MB (${r.economiaPercent}%)</text>`,
  ];
  // Mala "antes": pilha de camadas
  let y = 360;
  r.camadas.forEach((c, i) => {
    const h = Math.max(8, Math.round(c.tamanhoMB * escala));
    y -= h;
    partes.push(`<rect x="90" y="${y}" width="220" height="${h}" rx="6" fill="${cores[i % cores.length]}" stroke="#33302a" stroke-width="1.5"/>`);
    partes.push(`<text x="104" y="${y + Math.min(h - 4, 17)}" font-family="monospace" font-size="12" fill="#fff8ec">${c.instrucao} ${c.tamanhoMB} MB</text>`);
  });
  partes.push(`<rect x="78" y="86" width="244" height="286" rx="18" fill="none" stroke="#33302a" stroke-width="4"/>`);
  partes.push(`<text x="200" y="398" text-anchor="middle" font-family="monospace" font-size="15" fill="#33302a">antes: ${r.totalMB} MB</text>`);
  // Mala "depois": encolhida pelo vácuo
  const hDepois = Math.max(24, Math.round(r.otimizadoMB * escala));
  const yDepois = 372 - hDepois;
  partes.push(`<rect x="470" y="${yDepois}" width="180" height="${hDepois}" rx="14" fill="#2e6f6a" stroke="#33302a" stroke-width="3"/>`);
  for (let i = 1; i < 5; i++) {
    const yy = yDepois + Math.round((hDepois / 5) * i);
    partes.push(`<line x1="478" y1="${yy}" x2="642" y2="${yy}" stroke="#f3ead8" stroke-width="2" stroke-dasharray="6 5"/>`);
  }
  partes.push(`<circle cx="560" cy="${yDepois - 16}" r="13" fill="none" stroke="#33302a" stroke-width="4"/>`);
  partes.push(`<text x="560" y="${yDepois + hDepois / 2 + 5}" text-anchor="middle" font-family="monospace" font-size="16" fill="#fff8ec">${r.otimizadoMB} MB</text>`);
  partes.push(`<text x="560" y="398" text-anchor="middle" font-family="monospace" font-size="15" fill="#33302a">depois do vácuo</text>`);
  partes.push(`<text x="395" y="230" text-anchor="middle" font-family="monospace" font-size="30" fill="#c2571b">-&gt;</text>`);
  partes.push("</svg>", "");
  return partes.join("\n");
}
