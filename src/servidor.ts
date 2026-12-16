import { createServer, type Server } from "node:http";
import { analisarDockerfile } from "./docker.ts";
import { analiseDemo } from "./demo.ts";
import { paginaHTML } from "./pagina.ts";

export const PORTA = 7730;

function json(res: import("node:http").ServerResponse, valor: unknown): void {
  res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(valor, null, 2));
}

export function criarServidor(): Server {
  return createServer((req, res) => {
    const url = new URL(req.url ?? "/", "http://127.0.0.1");
    if (url.pathname === "/" && req.method === "GET") {
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      res.end(paginaHTML());
    } else if (url.pathname === "/api/health") {
      json(res, { ok: true, agente: "ara773", porta: PORTA });
    } else if (url.pathname === "/api/demo") {
      json(res, analiseDemo());
    } else if (url.pathname === "/api/analisar" && req.method === "POST") {
      let corpo = "";
      req.on("data", (c) => { corpo += c; if (corpo.length > 2_000_000) req.destroy(); });
      req.on("end", () => {
        try {
          const dados = JSON.parse(corpo) as { dockerfile?: string; dockerignore?: boolean };
          if (typeof dados.dockerfile !== "string" || !dados.dockerfile.trim()) {
            res.writeHead(400, { "Content-Type": "application/json; charset=utf-8" });
            res.end(JSON.stringify({ erro: 'informe {"dockerfile": "..."}' }));
            return;
          }
          json(res, analisarDockerfile(dados.dockerfile, { temDockerignore: dados.dockerignore === true }));
        } catch {
          res.writeHead(400, { "Content-Type": "application/json; charset=utf-8" });
          res.end(JSON.stringify({ erro: 'JSON inválido: {"dockerfile": "..."}' }));
        }
      });
    } else {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("não encontrado");
    }
  });
}

export function servir(): void {
  criarServidor().listen(PORTA, "127.0.0.1", () =>
    console.log(`ARA 773 Docker Otimizador em http://127.0.0.1:${PORTA} (só localhost)`));
}
