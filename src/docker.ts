// ARA 773 — Docker Otimizador: parser + regras + estimativa heurística.
// Tudo local, só biblioteca padrão. Estimativas são heurísticas rotuladas:
// servem para comparar antes/depois, não substituem `docker images`.

export interface Instrucao {
  linha: number;
  tipo: string;
  args: string;
  texto: string;
}

export interface Achado {
  codigo: string;
  severidade: "alta" | "media" | "baixa";
  titulo: string;
  detalhe: string;
  linha: number | null;
  economiaMB: number;
}

export interface Camada {
  indice: number;
  instrucao: string;
  resumo: string;
  linha: number;
  tamanhoMB: number;
}

export interface Analise {
  instrucoes: Instrucao[];
  estagios: { imagem: string; nome: string | null; linha: number }[];
  camadas: Camada[];
  achados: Achado[];
  baseMB: number;
  camadasMB: number;
  totalMB: number;
  otimizadoMB: number;
  economiaMB: number;
  economiaPercent: number;
  nota: number;
  pilha: string;
  dockerfileOtimizado: string;
  dockerignoreSugerido: string;
  aviso: string;
}

export const AVISO =
  "Estimativa heurística (ordem de grandeza por base e por camada), não medição: confira o tamanho real com `docker images` após o build.";

const TIPOS = new Set([
  "FROM", "RUN", "COPY", "ADD", "ENV", "ARG", "USER", "WORKDIR",
  "EXPOSE", "CMD", "ENTRYPOINT", "LABEL", "VOLUME", "HEALTHCHECK", "SHELL", "STOPSIGNAL",
]);

export function parseDockerfile(texto: string): Instrucao[] {
  const linhas = texto.split(/\r?\n/);
  const instrucoes: Instrucao[] = [];
  let buffer = "";
  let inicio = 0;
  for (let i = 0; i < linhas.length; i++) {
    const bruta = linhas[i];
    const limpa = bruta.trim();
    if (!buffer && (limpa === "" || limpa.startsWith("#"))) continue;
    if (!buffer) inicio = i + 1;
    const continua = /\\\s*$/.test(bruta);
    buffer += (buffer ? " " : "") + bruta.replace(/\\\s*$/, "").trim();
    if (continua) continue;
    const m = buffer.match(/^([A-Za-z]+)\s+(.*)$/s);
    if (m && TIPOS.has(m[1].toUpperCase())) {
      instrucoes.push({
        linha: inicio,
        tipo: m[1].toUpperCase(),
        args: m[2].replace(/\s+/g, " ").trim(),
        texto: buffer.replace(/\s+/g, " ").trim(),
      });
    }
    buffer = "";
  }
  if (buffer) {
    const m = buffer.match(/^([A-Za-z]+)\s+(.*)$/s);
    if (m && TIPOS.has(m[1].toUpperCase())) {
      instrucoes.push({ linha: inicio, tipo: m[1].toUpperCase(), args: m[2].trim(), texto: buffer.trim() });
    }
  }
  return instrucoes;
}

export function parseFrom(args: string): { imagem: string; nome: string | null } {
  const partes = args.split(/\s+/).filter((p) => !p.startsWith("--"));
  const imagem = partes[0] ?? "";
  const idx = partes.findIndex((p) => p.toUpperCase() === "AS");
  return { imagem, nome: idx >= 0 ? (partes[idx + 1] ?? null) : null };
}

function nomeBase(imagem: string): { nome: string; tag: string | null } {
  const semDigest = imagem.split("@")[0];
  const ultimo = semDigest.split("/").pop() ?? semDigest;
  const idx = ultimo.lastIndexOf(":");
  if (idx < 0) return { nome: ultimo.toLowerCase(), tag: null };
  return { nome: ultimo.slice(0, idx).toLowerCase(), tag: ultimo.slice(idx + 1).toLowerCase() };
}

// Heurística de tamanho da imagem base (MB, ordem de grandeza).
export function tamanhoBaseMB(imagem: string): number {
  const { nome, tag } = nomeBase(imagem);
  const t = tag ?? "";
  if (nome === "scratch") return 0;
  if (nome.includes("distroless")) return 25;
  if (nome === "alpine") return 8;
  if (nome === "busybox") return 5;
  const leve = t.includes("alpine");
  const slim = t.includes("slim");
  const tabela: Record<string, [number, number, number]> = {
    // [cheia, slim, alpine]
    node: [350, 85, 55],
    python: [380, 130, 50],
    golang: [850, 320, 260],
    go: [850, 320, 260],
    ruby: [320, 90, 55],
    php: [420, 110, 60],
    openjdk: [480, 180, 160],
    java: [480, 180, 160],
    rust: [900, 350, 300],
    ubuntu: [80, 80, 80],
    debian: [125, 75, 75],
    nginx: [190, 75, 45],
    postgres: [430, 160, 90],
    redis: [140, 70, 35],
  };
  const linha = tabela[nome];
  if (linha) return leve ? linha[2] : slim ? linha[1] : linha[0];
  if (leve) return 45;
  if (slim) return 80;
  return 220;
}

function baseLeveSugerida(imagem: string): string {
  const { nome, tag } = nomeBase(imagem);
  const versao = (tag ?? "").replace(/-(slim|alpine).*$/, "");
  const padrao: Record<string,string> = { node:"22", python:"3.12", ruby:"3.3", php:"8.3", nginx:"1.27", redis:"7" };
  const v = versao && versao !== "latest" ? versao : (padrao[nome] ?? "");
  if (["node", "python", "ruby", "php", "nginx", "redis"].includes(nome)) {
    return `${nome}:${v ? v + "-" : ""}alpine`;
  }
  if (nome === "golang" || nome === "rust") return "alpine:3.20";
  if (nome === "ubuntu" || nome === "debian") return "debian:bookworm-slim";
  return `${nome}:${v ? v + "-" : ""}slim`;
}

function ehPesada(imagem: string): boolean {
  const { nome, tag } = nomeBase(imagem);
  const t = tag ?? "";
  if (["alpine", "busybox", "scratch"].includes(nome) || nome.includes("distroless")) return false;
  if (t.includes("alpine") || t.includes("slim")) return false;
  return ["node", "python", "golang", "ruby", "php", "openjdk", "rust", "ubuntu", "debian", "nginx", "postgres"].includes(nome);
}

function tamanhoCamadaMB(ins: Instrucao): number {
  const a = ins.args.toLowerCase();
  switch (ins.tipo) {
    case "FROM": return tamanhoBaseMB(parseFrom(ins.args).imagem);
    case "RUN": {
      let mb = 2;
      if (/apt(-get)?\s+update/.test(a) && !/install/.test(a)) mb += 35;
      if (/apt(-get)?\s+install/.test(a)) {
        const pacotes = (a.split("install")[1] ?? "").split(/\s+/).filter((p) => p && !p.startsWith("-") && p !== "&&").length;
        mb += 45 + pacotes * 16;
        if (!a.includes("/var/lib/apt/lists")) mb += 35;
      }
      if (/apk\s+add/.test(a)) mb += 12;
      if (/pip3?\s+install/.test(a)) mb += a.includes("--no-cache-dir") ? 55 : 85;
      if (/npm\s+(install|ci)/.test(a)) mb += a.includes("--omit=dev") || a.includes("--production") ? 70 : 120;
      if (/yarn|pnpm\s+install/.test(a)) mb += 110;
      if (/go\s+(build|mod\s+download)/.test(a)) mb += 90;
      if (/cargo\s+build/.test(a)) mb += 160;
      if (/bundle\s+install/.test(a)) mb += 80;
      if (/make|gcc|g\+\+|build-essential/.test(a)) mb += 60;
      return mb;
    }
    case "COPY":
    case "ADD": {
      if (/--from=/.test(a)) return 18;
      if (/(^|\s)\.\s/.test(ins.args) || ins.args.startsWith(". ")) return 35;
      if (/node_modules|vendor|target/.test(a)) return 90;
      return 3;
    }
    default: return 0;
  }
}

function detectarPilha(ins: Instrucao[]): string {
  const tudo = ins.map((i) => i.texto.toLowerCase()).join("\n");
  if (/npm|yarn|pnpm|node/.test(tudo)) return "node";
  if (/pip|python|requirements/.test(tudo)) return "python";
  if (/golang|go build|go\.mod/.test(tudo)) return "go";
  if (/cargo|rust/.test(tudo)) return "rust";
  if (/bundle|ruby|gemfile/.test(tudo)) return "ruby";
  return "generica";
}

const MANIFESTOS: Record<string, string[]> = {
  node: ["package.json", "package-lock.json", "yarn.lock", "pnpm-lock.yaml"],
  python: ["requirements.txt", "pyproject.toml", "Pipfile"],
  go: ["go.mod", "go.sum"],
  rust: ["Cargo.toml", "Cargo.lock"],
  ruby: ["Gemfile", "Gemfile.lock"],
  generica: [],
};

function ehInstalacaoDeps(args: string): boolean {
  return /npm\s+(install|ci)|yarn(\s+install)?|pnpm\s+install|pip3?\s+install|bundle\s+install|go\s+mod\s+download|cargo\s+(build|fetch)/i.test(args);
}

export function dockerfileOtimizado(ins: Instrucao[], pilha: string): string {
  const froms = ins.filter((i) => i.tipo === "FROM");
  const imagem = froms.length ? parseFrom(froms[froms.length - 1].args).imagem : "alpine:3.20";
  const leve = baseLeveSugerida(imagem);
  const workdir = ins.find((i) => i.tipo === "WORKDIR")?.args ?? "/app";
  const expose = ins.filter((i) => i.tipo === "EXPOSE").map((i) => `EXPOSE ${i.args}`);
  const cmd = ins.filter((i) => i.tipo === "CMD" || i.tipo === "ENTRYPOINT").pop();
  const envs = ins.filter((i) => i.tipo === "ENV").map((i) => `ENV ${i.args}`);
  const usuario = pilha === "node" ? "node" : "app";
  const linhas: string[] = [
    "# Sugestão gerada pelo ARA 773 — revise comandos de build/artefatos da sua pilha.",
    `# Estágio 1: build (ferramentas pesadas ficam aqui, fora da imagem final)`,
    `FROM ${imagem === leve ? imagem : imagem.replace(/:latest$/, "")} AS build`,
    `WORKDIR ${workdir}`,
  ];
  if (pilha === "node") {
    linhas.push("COPY package.json package-lock.json ./", "RUN npm ci", "COPY . .", "RUN npm run build --if-present && npm prune --omit=dev");
  } else if (pilha === "python") {
    linhas.push("COPY requirements.txt ./", "RUN pip install --no-cache-dir -r requirements.txt", "COPY . .");
  } else if (pilha === "go") {
    linhas.push("COPY go.mod go.sum ./", "RUN go mod download", "COPY . .", "RUN CGO_ENABLED=0 go build -trimpath -ldflags=\"-s -w\" -o /app/servidor .");
  } else if (pilha === "rust") {
    linhas.push("COPY Cargo.toml Cargo.lock ./", "COPY . .", "RUN cargo build --release");
  } else if (pilha === "ruby") {
    linhas.push("COPY Gemfile Gemfile.lock ./", "RUN bundle install --without development test", "COPY . .");
  } else {
    linhas.push("COPY . .");
  }
  linhas.push("", "# Estágio 2: runtime leve, sem ferramentas de build", `FROM ${leve}`, `WORKDIR ${workdir}`);
  if (pilha === "go") linhas.push("COPY --from=build /app/servidor ./servidor");
  else if (pilha === "rust") linhas.push("COPY --from=build /app/target/release/* ./");
  else if (pilha === "node") linhas.push("COPY --from=build /app .");
  else linhas.push("COPY --from=build /app .");
  linhas.push(...envs);
  if (usuario === "app") linhas.push("RUN addgroup -S app && adduser -S app -G app");
  linhas.push(`USER ${usuario}`, ...expose);
  linhas.push(cmd ? `${cmd.tipo} ${cmd.args}` : 'CMD ["./servidor"]');
  return linhas.join("\n") + "\n";
}

export const DOCKERIGNORE_SUGERIDO = [
  ".git", ".github", "node_modules", "dist", "build", "target",
  "__pycache__", ".venv", "*.log", ".env", ".DS_Store", "coverage",
].join("\n") + "\n";

export interface OpcoesAnalise {
  temDockerignore?: boolean;
}

export function analisarDockerfile(texto: string, opcoes: OpcoesAnalise = {}): Analise {
  const ins = parseDockerfile(texto);
  const froms = ins.filter((i) => i.tipo === "FROM");
  const estagios = froms.map((f) => ({ ...parseFrom(f.args), linha: f.linha }));
  const pilha = detectarPilha(ins);
  const achados: Achado[] = [];
  const add = (a: Achado) => achados.push(a);

  // Base pesada / latest (último estágio é o que vai para produção)
  const ultima = estagios[estagios.length - 1];
  if (ultima) {
    const { tag } = nomeBase(ultima.imagem);
    const aliases = new Set(estagios.map((e) => e.nome).filter(Boolean));
    if (!aliases.has(ultima.imagem) && ultima.imagem !== "scratch") {
      if (!tag || tag === "latest") {
        add({ codigo: "base-latest", severidade: "media", titulo: "Base sem versão fixada (latest)",
          detalhe: `\`${ultima.imagem}\` muda sem aviso: fixe a versão para builds reproduzíveis e cache previsível.`,
          linha: ultima.linha, economiaMB: 0 });
      }
      if (ehPesada(ultima.imagem)) {
        const atual = tamanhoBaseMB(ultima.imagem);
        const leve = baseLeveSugerida(ultima.imagem);
        add({ codigo: "base-pesada", severidade: "alta", titulo: "Imagem base pesada",
          detalhe: `\`${ultima.imagem}\` ≈ ${atual} MB; \`${leve}\` ≈ ${tamanhoBaseMB(leve)} MB cumpre o mesmo papel no runtime.`,
          linha: ultima.linha, economiaMB: Math.max(0, atual - tamanhoBaseMB(leve)) });
      }
    }
  }

  for (const i of ins) {
    const a = i.args.toLowerCase();
    if (i.tipo === "RUN" && /apt(-get)?\s+install/.test(a)) {
      if (!a.includes("--no-install-recommends")) {
        add({ codigo: "apt-recommends", severidade: "media", titulo: "apt sem --no-install-recommends",
          detalhe: "Pacotes recomendados incham a camada sem serem pedidos.", linha: i.linha, economiaMB: 25 });
      }
      if (!a.includes("rm -rf /var/lib/apt/lists")) {
        add({ codigo: "apt-sem-limpeza", severidade: "media", titulo: "apt sem limpar as listas",
          detalhe: "Adicione `&& rm -rf /var/lib/apt/lists/*` no mesmo RUN: apagar em camada separada não encolhe a imagem.",
          linha: i.linha, economiaMB: 35 });
      }
    }
    if (i.tipo === "RUN" && /pip3?\s+install/.test(a) && !a.includes("--no-cache-dir")) {
      add({ codigo: "pip-cache", severidade: "baixa", titulo: "pip guardando cache na imagem",
        detalhe: "Use `pip install --no-cache-dir`: o cache do pip não serve dentro do contêiner.", linha: i.linha, economiaMB: 30 });
    }
    if (i.tipo === "ADD") {
      const origem = i.args.split(/\s+/).filter((p) => !p.startsWith("--"))[0] ?? "";
      const ehUrl = /^https?:\/\//.test(origem);
      const ehTar = /\.(tar|tgz|tar\.gz|tar\.bz2|tar\.xz)$/.test(origem);
      if (!ehUrl && !ehTar) {
        add({ codigo: "add-vs-copy", severidade: "baixa", titulo: "ADD onde COPY basta",
          detalhe: `\`ADD ${origem}\` só se justifica para URL ou tarball com extração automática; para arquivo local, COPY é explícito e previsível.`,
          linha: i.linha, economiaMB: 0 });
      }
    }
  }

  // Cache: COPY . antes de instalar dependências quebra o cache a cada edição
  const idxCopiaTudo = ins.findIndex((i) => (i.tipo === "COPY" || i.tipo === "ADD") && /^(\.\/?|\.\s)/.test(i.args) && !i.args.includes("--from"));
  const idxDeps = ins.findIndex((i) => i.tipo === "RUN" && ehInstalacaoDeps(i.args));
  const manifestos = MANIFESTOS[pilha] ?? [];
  const copiaManifestoAntes = idxDeps > 0 && ins.slice(0, idxDeps).some(
    (i) => i.tipo === "COPY" && manifestos.some((m) => i.args.includes(m)));
  if (idxCopiaTudo >= 0 && idxDeps > idxCopiaTudo && !copiaManifestoAntes) {
    add({ codigo: "cache-copy", severidade: "alta", titulo: "COPY . antes das dependências (cache quebrado)",
      detalhe: `Copie só o manifesto (${manifestos.join(", ") || "arquivo de dependências"}), instale, e só então copie o código: editar um arquivo não deve reinstalar tudo.`,
      linha: ins[idxCopiaTudo].linha, economiaMB: 0 });
  }

  // Multi-stage
  const temBuild = ins.some((i) => i.tipo === "RUN" && /npm\s+(install|ci)|pip3?\s+install|cargo\s+build|go\s+build|make|gcc|g\+\+|build-essential|bundle\s+install/i.test(i.args));
  if (estagios.length <= 1 && temBuild) {
    add({ codigo: "sem-multi-stage", severidade: "alta", titulo: "Sem multi-stage build",
      detalhe: "Ferramentas e dependências de build vão para a imagem final. Separe build e runtime com dois FROM e COPY --from=build.",
      linha: ultima?.linha ?? null, economiaMB: 90 });
  }

  // Root no estágio final
  const idxUltimoFrom = ins.map((i) => i.tipo).lastIndexOf("FROM");
  const usersFinais = ins.slice(idxUltimoFrom + 1).filter((i) => i.tipo === "USER");
  const ultimoUser = usersFinais[usersFinais.length - 1];
  if (!ultimoUser || /^(root|0)(:.*)?$/.test(ultimoUser.args.trim())) {
    add({ codigo: "root", severidade: "alta", titulo: "Contêiner rodando como root",
      detalhe: "Sem USER (ou USER root), um vazamento da aplicação vira root no contêiner. Crie um usuário sem privilégios e use USER.",
      linha: ultimoUser?.linha ?? null, economiaMB: 0 });
  }

  // RUNs consecutivos separados
  let sequencia = 0;
  let maiorSequencia = 0;
  let linhaSequencia: number | null = null;
  for (const i of ins) {
    if (i.tipo === "RUN") { sequencia++; if (sequencia > maiorSequencia) { maiorSequencia = sequencia; linhaSequencia = i.linha; } }
    else if (i.tipo !== "ENV" && i.tipo !== "ARG") sequencia = 0;
  }
  if (maiorSequencia >= 3) {
    add({ codigo: "run-separadas", severidade: "baixa", titulo: `${maiorSequencia} camadas RUN seguidas`,
      detalhe: "Junte RUNs relacionados com && numa camada só: menos camadas, e a limpeza (rm) passa a encolher de verdade.",
      linha: linhaSequencia, economiaMB: 10 });
  }

  if (opcoes.temDockerignore === false) {
    add({ codigo: "dockerignore-ausente", severidade: "media", titulo: "Sem .dockerignore",
      detalhe: ".git, node_modules e artefatos locais entram no contexto e podem vazar para a imagem (e quebrar o cache). Veja a sugestão gerada.",
      linha: null, economiaMB: 20 });
  }

  const camadas: Camada[] = ins
    .filter((i) => ["FROM", "RUN", "COPY", "ADD"].includes(i.tipo))
    .map((i, idx) => ({
      indice: idx + 1,
      instrucao: i.tipo,
      resumo: i.texto.length > 72 ? i.texto.slice(0, 69) + "…" : i.texto,
      linha: i.linha,
      tamanhoMB: tamanhoCamadaMB(i),
    }));

  const baseMB = ultima ? tamanhoBaseMB(ultima.imagem) : 0;
  const camadasMB = camadas.filter((c) => c.instrucao !== "FROM").reduce((s, c) => s + c.tamanhoMB, 0);
  const totalMB = baseMB + camadasMB;
  const economiaBruta = achados.reduce((s, a) => s + a.economiaMB, 0);
  const economiaMB = Math.min(economiaBruta, Math.max(0, totalMB - 15));
  const otimizadoMB = totalMB - economiaMB;
  const desconto = achados.reduce((s, a) => s + (a.severidade === "alta" ? 12 : a.severidade === "media" ? 7 : 4), 0);
  const nota = Math.max(0, Math.min(100, 100 - desconto));

  const ordem = { alta: 0, media: 1, baixa: 2 };
  achados.sort((x, y) => ordem[x.severidade] - ordem[y.severidade] || y.economiaMB - x.economiaMB);

  return {
    instrucoes: ins, estagios, camadas, achados,
    baseMB, camadasMB, totalMB, otimizadoMB, economiaMB,
    economiaPercent: totalMB ? Math.round((economiaMB / totalMB) * 100) : 0,
    nota, pilha,
    dockerfileOtimizado: dockerfileOtimizado(ins, pilha),
    dockerignoreSugerido: DOCKERIGNORE_SUGERIDO,
    aviso: AVISO,
  };
}
