import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { analisarDockerfile } from "./docker.ts";
import { analiseDemo, resumoTexto, DOCKERFILE_DEMO } from "./demo.ts";
import { graficoSVG } from "./grafico.ts";
import { servir, PORTA } from "./servidor.ts";

export const VERSAO = "1.0.0";

const USO = `ARA 773 — Docker Otimizador (mala de viagem a vácuo)
Imagens menores e builds rápidos: camadas, cache e multi-stage. Nada sai da máquina.

Uso:
  ara773 demo                       análise determinística do exemplo inchado
  ara773 analisar <Dockerfile>      analisa o seu Dockerfile (confere .dockerignore ao lado)
  ara773 otimizar <Dockerfile>      só o Dockerfile multi-stage sugerido
  ara773 exemplo                    imprime o Dockerfile de exemplo
  ara773 grafico                    SVG antes/depois da demo (stdout)
  ara773 serve                      interface web em http://127.0.0.1:${PORTA}
  ara773 --version | --help
`;

const [comando, ...resto] = process.argv.slice(2);
switch (comando) {
  case undefined:
  case "--help":
  case "-h":
    process.stdout.write(USO);
    break;
  case "--version":
  case "-v":
    console.log("ara773", VERSAO);
    break;
  case "demo":
    process.stdout.write(resumoTexto(analiseDemo()));
    break;
  case "exemplo":
    process.stdout.write(DOCKERFILE_DEMO);
    break;
  case "grafico":
    process.stdout.write(graficoSVG());
    break;
  case "serve":
    servir();
    break;
  case "analisar":
  case "otimizar": {
    const arquivo = resto.find((a) => !a.startsWith("--"));
    if (!arquivo) { console.error("informe o caminho do Dockerfile"); process.exit(1); }
    const texto = readFileSync(arquivo, "utf8");
    const temDockerignore = existsSync(join(dirname(arquivo) || ".", ".dockerignore"));
    const rel = analisarDockerfile(texto, { temDockerignore });
    process.stdout.write(comando === "otimizar" ? rel.dockerfileOtimizado : resumoTexto(rel));
    break;
  }
  default:
    console.error("comando desconhecido:", comando);
    process.stdout.write(USO);
    process.exit(1);
}
