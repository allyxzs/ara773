import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import type { Server } from "node:http";
import { criarServidor } from "../src/servidor.ts";
import { DOCKERFILE_DEMO } from "../src/demo.ts";

let servidor: Server;
let base = "";

before(async () => {
  servidor = criarServidor();
  await new Promise<void>((resolve) => servidor.listen(0, "127.0.0.1", resolve));
  const endereco = servidor.address();
  if (typeof endereco === "object" && endereco) base = `http://127.0.0.1:${endereco.port}`;
});
after(() => servidor.close());

test("health exato", async () => {
  const r = await (await fetch(`${base}/api/health`)).json();
  assert.deepEqual(r, { ok: true, agente: "ara773", porta: 7730 });
});

test("demo da API traz camadas, achados e sugerido", async () => {
  const r = await (await fetch(`${base}/api/demo`)).json();
  assert.equal(r.pilha, "node");
  assert.ok(r.camadas.length >= 5);
  assert.ok(r.achados.length >= 8);
  assert.match(r.dockerfileOtimizado, /AS build/);
});

test("POST /api/analisar analisa Dockerfile enviado", async () => {
  const resp = await fetch(`${base}/api/analisar`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ dockerfile: DOCKERFILE_DEMO }),
  });
  assert.equal(resp.status, 200);
  const r = await resp.json();
  assert.ok(r.achados.some((a: { codigo: string }) => a.codigo === "base-pesada"));
  assert.ok(r.totalMB > r.otimizadoMB);
});

test("POST inválido retorna 400 e rota desconhecida 404", async () => {
  const resp = await fetch(`${base}/api/analisar`, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: "{}",
  });
  assert.equal(resp.status, 400);
  assert.equal((await fetch(`${base}/nada`)).status, 404);
});

test("página é a mala a vácuo", async () => {
  const html = await (await fetch(`${base}/`)).text();
  assert.match(html, /ARA 773/);
  assert.match(html, /bomba de vácuo/);
  assert.match(html, /Dentro da mala/);
  assert.match(html, /\/api\/analisar/);
});
