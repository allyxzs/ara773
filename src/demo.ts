import { analisarDockerfile, type Analise } from "./docker.ts";

// Demo determinística offline: mesmo Dockerfile inchado de exemplo/Dockerfile,
// sem .dockerignore ao lado. Data de referência fixa: 2026-12-16.
export const DOCKERFILE_DEMO = `# Exemplo fictício (propositalmente inchado) para o ARA 773 analisar.
FROM node:latest
WORKDIR /app
COPY . .
RUN apt-get update
RUN apt-get install -y python3 make g++
RUN npm install
ADD config.json /app/config.json
ENV NODE_ENV=production
EXPOSE 3000
CMD ["node", "servidor.js"]
`;

export function analiseDemo(): Analise {
  return analisarDockerfile(DOCKERFILE_DEMO, { temDockerignore: false });
}

export function resumoTexto(r: Analise): string {
  const linhas: string[] = [];
  linhas.push("ARA 773 — Docker Otimizador (mala de viagem a vácuo)");
  linhas.push(`Pilha detectada: ${r.pilha} · estágios: ${r.estagios.length} · camadas: ${r.camadas.length}`);
  linhas.push("");
  linhas.push("Camadas (roupas dobradas na mala):");
  for (const c of r.camadas) {
    linhas.push(`  ${String(c.indice).padStart(2)}  ${c.instrucao.padEnd(5)} ${String(c.tamanhoMB).padStart(4)} MB  ${c.resumo}`);
  }
  linhas.push("");
  linhas.push(`Tamanho estimado: ${r.totalMB} MB (base ${r.baseMB} MB + camadas ${r.camadasMB} MB)`);
  linhas.push(`Após otimizar:    ${r.otimizadoMB} MB  (economia ≈ ${r.economiaMB} MB, ${r.economiaPercent}%)`);
  linhas.push(`Nota da mala: ${r.nota}/100`);
  linhas.push("");
  linhas.push(`Achados (${r.achados.length}):`);
  for (const a of r.achados) {
    const onde = a.linha ? ` (linha ${a.linha})` : "";
    const eco = a.economiaMB ? `  [−${a.economiaMB} MB]` : "";
    linhas.push(`  [${a.severidade}] ${a.titulo}${onde}${eco}`);
    linhas.push(`      ${a.detalhe}`);
  }
  linhas.push("");
  linhas.push("Dockerfile otimizado sugerido (multi-stage):");
  linhas.push(r.dockerfileOtimizado.trimEnd());
  linhas.push("");
  linhas.push(".dockerignore sugerido:");
  linhas.push(r.dockerignoreSugerido.trimEnd());
  linhas.push("");
  linhas.push(r.aviso);
  return linhas.join("\n") + "\n";
}
