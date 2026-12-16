# ARA 773 — Docker Otimizador

![demo](assets/demo.gif)

<img src="assets/logo.svg" width="120" alt="logo ARA 773: mala de viagem com camadas dobradas e válvula de vácuo">

**Sua imagem é uma mala estourando o zíper: a gente dobra cada camada, tira o que não viaja e liga a bomba de vácuo.**

O ARA 773 analisa o seu `Dockerfile` localmente — camadas, cache, multi-stage — estima o tamanho da imagem, aponta o que está pesando (com a economia de cada achado) e gera um Dockerfile otimizado multi-stage para revisar. Imagens menores, builds rápidos, nada sai da sua máquina.

![print da interface](assets/print.png)

## O que ele faz

- **Parser de Dockerfile de verdade**: `FROM`/`RUN`/`COPY`/`ADD`/`ENV`/`ARG`/`USER`/`WORKDIR`/`EXPOSE`/`CMD`/`ENTRYPOINT`, comentários e continuações com `\`, estágios nomeados (`AS build`).
- **Regras que pesam na mala**: base pesada ou `latest` sem versão fixada; `apt-get install` sem `--no-install-recommends` e sem limpar `/var/lib/apt/lists`; `COPY . .` antes de instalar dependências (cache quebrado a cada edição); sem multi-stage build; contêiner rodando como root; `ADD` onde `COPY` basta; camadas `RUN` separadas que poderiam ser uma só; `.dockerignore` ausente; cache do pip dentro da imagem.
- **Estimativa de tamanho rotulada**: base + camadas por heurística de ordem de grandeza, economia potencial, percentual e nota da mala (0–100). É estimativa para comparar antes/depois — confira o tamanho real com `docker images` após o build.
- **Dockerfile otimizado sugerido**: multi-stage com manifesto copiado antes do código (cache de dependências), runtime leve (`-alpine`/`-slim`), usuário sem privilégios, preservando `WORKDIR`, `ENV`, `EXPOSE` e `CMD`/`ENTRYPOINT`. Detecta a pilha (Node, Python, Go, Rust, Ruby) e sugere também um `.dockerignore`.
- **Interface mala de viagem a vácuo**: camadas como roupas dobradas empilhadas dentro da mala (correias, alça, rodinhas, etiqueta de bagagem), achados na lista de bagagem e o botão da bomba de vácuo encolhendo a pilha.

![gráfico antes e depois](assets/grafico.svg)

## Exemplo conferido (saída real da demo)

O exemplo é propositalmente inchado (`exemplo/Dockerfile`, sem `.dockerignore` ao lado):

```console
$ ./bin/ara773 demo
ARA 773 — Docker Otimizador (mala de viagem a vácuo)
Pilha detectada: node · estágios: 1 · camadas: 6

Camadas (roupas dobradas na mala):
   1  FROM   350 MB  FROM node:latest
   2  COPY    35 MB  COPY . .
   3  RUN     37 MB  RUN apt-get update
   4  RUN    190 MB  RUN apt-get install -y python3 make g++
   5  RUN    122 MB  RUN npm install
   6  ADD      3 MB  ADD config.json /app/config.json

Tamanho estimado: 737 MB (base 350 MB + camadas 387 MB)
Após otimizar:    262 MB  (economia ≈ 475 MB, 64%)
Nota da mala: 16/100

Achados (10):
  [alta] Imagem base pesada (linha 2)  [−295 MB]
      `node:latest` ≈ 350 MB; `node:22-alpine` ≈ 55 MB cumpre o mesmo papel no runtime.
  [alta] Sem multi-stage build (linha 2)  [−90 MB]
      Ferramentas e dependências de build vão para a imagem final. Separe build e runtime com dois FROM e COPY --from=build.
  [alta] COPY . antes das dependências (cache quebrado) (linha 4)
      Copie só o manifesto (package.json, package-lock.json, yarn.lock, pnpm-lock.yaml), instale, e só então copie o código: editar um arquivo não deve reinstalar tudo.
  [alta] Contêiner rodando como root
      Sem USER (ou USER root), um vazamento da aplicação vira root no contêiner. Crie um usuário sem privilégios e use USER.
  [media] apt sem limpar as listas (linha 6)  [−35 MB]
      Adicione `&& rm -rf /var/lib/apt/lists/*` no mesmo RUN: apagar em camada separada não encolhe a imagem.
  [media] apt sem --no-install-recommends (linha 6)  [−25 MB]
      Pacotes recomendados incham a camada sem serem pedidos.
  [media] Sem .dockerignore  [−20 MB]
      .git, node_modules e artefatos locais entram no contexto e podem vazar para a imagem (e quebrar o cache). Veja a sugestão gerada.
  [media] Base sem versão fixada (latest) (linha 2)
      `node:latest` muda sem aviso: fixe a versão para builds reproduzíveis e cache previsível.
  [baixa] 3 camadas RUN seguidas (linha 7)  [−10 MB]
      Junte RUNs relacionados com && numa camada só: menos camadas, e a limpeza (rm) passa a encolher de verdade.
  [baixa] ADD onde COPY basta (linha 8)
      `ADD config.json` só se justifica para URL ou tarball com extração automática; para arquivo local, COPY é explícito e previsível.

Dockerfile otimizado sugerido (multi-stage):
# Sugestão gerada pelo ARA 773 — revise comandos de build/artefatos da sua pilha.
# Estágio 1: build (ferramentas pesadas ficam aqui, fora da imagem final)
FROM node AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build --if-present && npm prune --omit=dev

# Estágio 2: runtime leve, sem ferramentas de build
FROM node:22-alpine
WORKDIR /app
COPY --from=build /app .
ENV NODE_ENV=production
USER node
EXPOSE 3000
CMD ["node", "servidor.js"]

.dockerignore sugerido:
.git
.github
node_modules
dist
build
target
__pycache__
.venv
*.log
.env
.DS_Store
coverage

Estimativa heurística (ordem de grandeza por base e por camada), não medição: confira o tamanho real com `docker images` após o build.
```

## Como rodar

Requer Node.js 22+ (type stripping nativo). Zero dependências.

```bash
./bin/ara773 demo                        # análise determinística do exemplo
./bin/ara773 analisar exemplo/Dockerfile # analisa o seu Dockerfile
./bin/ara773 analisar ./Dockerfile       # (confere .dockerignore ao lado)
./bin/ara773 otimizar ./Dockerfile       # só o Dockerfile multi-stage sugerido
./bin/ara773 exemplo                     # imprime o Dockerfile de exemplo
./bin/ara773 grafico > assets/grafico.svg
./bin/ara773 serve                       # interface em http://127.0.0.1:7730
./bin/ara773 --version
```

Ou via Makefile: `make demo`, `make serve`, `make test`, `make check`.

## API local

Servidor só em `127.0.0.1:7730`, sem rede externa, sem CDN, sem telemetria.

| Rota | Resposta |
|---|---|
| `GET /` | página da mala a vácuo |
| `GET /api/health` | `{"ok":true,"agente":"ara773","porta":7730}` |
| `GET /api/demo` | análise completa da demo (JSON) |
| `POST /api/analisar` | `{"dockerfile":"...","dockerignore":false}` → análise (JSON) |

A análise traz `camadas` (instrução, resumo, linha, MB estimado), `achados` (código, severidade, título, detalhe, linha, economia), `totalMB`, `otimizadoMB`, `economiaMB`, `economiaPercent`, `nota`, `dockerfileOtimizado`, `dockerignoreSugerido` e o `aviso` da estimativa.

## Testes

```bash
node --test tests/*.test.ts   # ou: make test
make check                    # testes + gráfico determinístico (diff) + demo + exemplo
```

12 testes cobrindo parser (continuações, estágios), cada regra, Dockerfile enxuto com nota alta, estimativa, sugerido multi-stage, demo/gráfico determinísticos e o servidor (health, demo, POST, 400/404, página).

## Privacidade

Local e privado por desenho: o Dockerfile analisado nunca sai da máquina, o servidor escuta só em `127.0.0.1`, não há dependências, CDN nem telemetria. A estimativa de tamanho é heurística (ordem de grandeza), não medição — o número oficial é o do `docker images` depois do build, e o Dockerfile sugerido deve ser revisado (comandos de build e artefatos variam por projeto) antes de ir para produção.

## Licença

MIT © 2026 allyxzs — veja [LICENSE](LICENSE).
