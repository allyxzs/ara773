import { test } from "node:test";
import assert from "node:assert/strict";
import { analisarDockerfile, parseDockerfile, parseFrom, tamanhoBaseMB } from "../src/docker.ts";
import { analiseDemo, resumoTexto, DOCKERFILE_DEMO } from "../src/demo.ts";
import { graficoSVG } from "../src/grafico.ts";

const codigos = (r: ReturnType<typeof analisarDockerfile>) => r.achados.map((a) => a.codigo);

test("parser lê instruções, comentários e continuações com linha inicial", () => {
  const ins = parseDockerfile([
    "# comentário",
    "FROM python:3.12-slim AS build",
    "RUN apt-get update && \\",
    "    apt-get install -y --no-install-recommends gcc && \\",
    "    rm -rf /var/lib/apt/lists/*",
    "COPY . .",
    "EXPOSE 8000",
    'CMD ["python", "app.py"]',
  ].join("\n"));
  assert.deepEqual(ins.map((i) => i.tipo), ["FROM", "RUN", "COPY", "EXPOSE", "CMD"]);
  assert.equal(ins[1].linha, 3);
  assert.match(ins[1].args, /rm -rf \/var\/lib\/apt\/lists/);
  assert.deepEqual(parseFrom("node:22-alpine AS build"), { imagem: "node:22-alpine", nome: "build" });
  assert.deepEqual(parseFrom("--platform=linux/amd64 golang:1.23"), { imagem: "golang:1.23", nome: null });
});

test("demo inchada dispara as regras principais", () => {
  const r = analiseDemo();
  for (const c of ["base-latest", "base-pesada", "apt-recommends", "apt-sem-limpeza",
    "cache-copy", "sem-multi-stage", "root", "add-vs-copy", "run-separadas", "dockerignore-ausente"]) {
    assert.ok(codigos(r).includes(c), `faltou ${c}: ${codigos(r)}`);
  }
  assert.equal(r.pilha, "node");
  assert.ok(r.totalMB > r.otimizadoMB && r.economiaMB > 0 && r.economiaPercent > 30);
  assert.ok(r.nota < 50);
  assert.match(r.aviso, /heurística/);
});

test("Dockerfile enxuto multi-stage ganha nota alta e poucos achados", () => {
  const bom = [
    "FROM node:22-alpine AS build",
    "WORKDIR /app",
    "COPY package.json package-lock.json ./",
    "RUN npm ci",
    "COPY . .",
    "RUN npm run build",
    "FROM node:22-alpine",
    "WORKDIR /app",
    "COPY --from=build /app/dist ./dist",
    "USER node",
    "EXPOSE 3000",
    'CMD ["node", "dist/servidor.js"]',
  ].join("\n");
  const r = analisarDockerfile(bom, { temDockerignore: true });
  assert.equal(r.estagios.length, 2);
  assert.ok(r.nota >= 90, `nota ${r.nota}: ${codigos(r)}`);
  assert.ok(!codigos(r).includes("root"));
  assert.ok(!codigos(r).includes("cache-copy"));
  assert.ok(!codigos(r).includes("sem-multi-stage"));
});

test("regras isoladas: pip cache, ADD tarball/URL ok, USER root", () => {
  const r = analisarDockerfile([
    "FROM python:3.12-slim",
    "COPY requirements.txt ./",
    "RUN pip install -r requirements.txt",
    "ADD https://exemplo.invalid/pacote.tar.gz /tmp/",
    "ADD arquivo.tar.gz /opt/",
    "USER root",
    'CMD ["python", "app.py"]',
  ].join("\n"), { temDockerignore: true });
  assert.ok(codigos(r).includes("pip-cache"));
  assert.ok(codigos(r).includes("root"));
  assert.ok(!codigos(r).includes("add-vs-copy"));
  assert.ok(!codigos(r).includes("base-pesada"));
});

test("estimativa: base leve é menor que pesada e camadas somam", () => {
  assert.ok(tamanhoBaseMB("node:22-alpine") < tamanhoBaseMB("node:22"));
  assert.ok(tamanhoBaseMB("python:3.12-slim") < tamanhoBaseMB("python:latest"));
  assert.equal(tamanhoBaseMB("scratch"), 0);
  const r = analiseDemo();
  assert.equal(r.totalMB, r.baseMB + r.camadasMB);
  assert.equal(r.otimizadoMB, r.totalMB - r.economiaMB);
  assert.ok(r.camadas.every((c) => c.tamanhoMB >= 0));
});

test("sugerido é multi-stage, fixa usuário e preserva porta/CMD", () => {
  const r = analiseDemo();
  const s = r.dockerfileOtimizado;
  assert.equal((s.match(/^FROM /gm) ?? []).length, 2);
  assert.match(s, /AS build/);
  assert.match(s, /COPY --from=build/);
  assert.match(s, /node:.*-alpine|node:alpine/);
  assert.match(s, /USER node/);
  assert.match(s, /EXPOSE 3000/);
  assert.match(s, /CMD \["node", "servidor\.js"\]/);
  assert.match(s, /COPY package\.json package-lock\.json/);
  assert.match(r.dockerignoreSugerido, /node_modules/);
});

test("demo e gráfico são determinísticos", () => {
  assert.equal(resumoTexto(analiseDemo()), resumoTexto(analiseDemo()));
  assert.equal(graficoSVG(), graficoSVG());
  assert.match(graficoSVG(), /antes: \d+ MB/);
  assert.match(DOCKERFILE_DEMO, /FROM node:latest/);
});
