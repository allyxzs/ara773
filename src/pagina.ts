import { DOCKERFILE_DEMO } from "./demo.ts";

// UI-objeto: mala de viagem aberta sendo compactada a vácuo.
// Camadas = roupas dobradas empilhadas; zíper ao redor; bomba de vácuo encolhe a pilha.
export function paginaHTML(): string {
  return `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>ARA 773 — Docker Otimizador</title>
<style>
  * { box-sizing: border-box; }
  body { margin:0; font-family: Georgia, "Times New Roman", serif; background:#e9dfc9;
         background-image: repeating-linear-gradient(0deg, transparent 0 26px, rgba(90,70,40,.07) 26px 27px);
         color:#33302a; }
  header { display:flex; align-items:center; gap:18px; padding:22px 30px 6px; }
  .etiqueta { background:#fff8ec; border:2px dashed #8a3324; border-radius:8px; padding:10px 18px;
              transform:rotate(-2deg); box-shadow:2px 3px 0 rgba(51,48,42,.25); }
  .etiqueta b { font-size:26px; letter-spacing:.5px; }
  .etiqueta span { display:block; font-family:ui-monospace,monospace; font-size:12px; color:#8a3324; }
  header p { max-width:520px; margin:0; font-style:italic; }
  main { display:grid; grid-template-columns: minmax(340px,1.15fr) minmax(320px,1fr); gap:26px; padding:18px 30px 34px; }
  @media (max-width:900px){ main{grid-template-columns:1fr;} }
  /* A mala */
  .mala { position:relative; background:#2e6f6a; border:5px solid #1f4c48; border-radius:26px;
          padding:34px 30px 30px; box-shadow: inset 0 0 0 6px #35817b, 6px 8px 0 rgba(51,48,42,.25); }
  .mala::before { content:""; position:absolute; inset:12px; border:3px dashed #d9c9a3; border-radius:18px; pointer-events:none; }
  .alca { width:190px; height:34px; margin:-62px auto 16px; border:9px solid #5b3a22; border-bottom:none;
          border-radius:60px 60px 0 0; background:transparent; }
  .correia { position:absolute; top:0; bottom:0; width:34px; background:#c2571b; opacity:.92;
             border-left:3px solid #8a3d10; border-right:3px solid #8a3d10; }
  .correia.esq{left:56px}.correia.dir{right:56px}
  .fivela { position:absolute; left:50%; top:44%; transform:translate(-50%,-50%); width:64px; height:44px;
            background:#d9a441; border:4px solid #7a5a17; border-radius:8px; z-index:3; }
  .forro { position:relative; background:#f6eeda; border-radius:14px; padding:18px 18px 14px; min-height:330px; overflow:hidden; }
  .forro h2 { margin:0 0 4px; font-size:19px; }
  .forro .sub { font-family:ui-monospace,monospace; font-size:12px; color:#6b6252; margin-bottom:12px; }
  #pilha { display:flex; flex-direction:column-reverse; gap:5px; transform-origin:bottom center;
           transition: transform 1.6s cubic-bezier(.6,0,.3,1), filter 1.6s; }
  #pilha.vacuo { transform: scaleY(.38) scaleX(.94); filter:saturate(.75) brightness(.96); }
  .roupa { border:2px solid rgba(51,48,42,.55); border-radius:9px; padding:7px 12px; color:#fff8ec;
           font-family:ui-monospace,monospace; font-size:12.5px; display:flex; justify-content:space-between; gap:10px;
           box-shadow: inset 0 -7px 0 rgba(0,0,0,.16), inset 0 3px 0 rgba(255,255,255,.22); }
  .roupa .mb { font-weight:bold; white-space:nowrap; }
  .valvula { position:absolute; right:16px; top:14px; width:44px; height:44px; border-radius:50%;
             border:5px solid #33302a; background:radial-gradient(circle at 38% 34%, #fff8ec 0 18%, #b9ac8f 55%, #7d725c);
             z-index:2; }
  .valvula::after{content:"vácuo"; position:absolute; top:46px; left:50%; transform:translateX(-50%);
                  font-family:ui-monospace,monospace; font-size:10px; color:#6b6252;}
  .rodinhas { display:flex; justify-content:space-between; padding:8px 70px 0; }
  .rodinhas i { width:30px; height:30px; border-radius:50%; background:#33302a; border:5px solid #171512; display:block; }
  .placar { display:flex; gap:12px; flex-wrap:wrap; margin-top:16px; }
  .cartao { background:#fff8ec; border:2px solid #8a7a5c; border-radius:10px; padding:8px 14px; transform:rotate(-1deg); }
  .cartao:nth-child(2){transform:rotate(1.2deg)} .cartao:nth-child(3){transform:rotate(-.6deg)}
  .cartao small{display:block;font-family:ui-monospace,monospace;font-size:10.5px;color:#6b6252;text-transform:uppercase}
  .cartao b{font-size:21px}
  button { font-family:inherit; cursor:pointer; }
  .bomba { margin-top:16px; background:#c2571b; color:#fff8ec; border:3px solid #7c3510; border-radius:999px;
           padding:12px 24px; font-size:17px; font-weight:bold; box-shadow:0 4px 0 #7c3510; }
  .bomba:active{transform:translateY(3px);box-shadow:0 1px 0 #7c3510}
  /* Lista de bagagem (editor + achados) */
  .lista { background:#fffdf4; border:2px solid #cbbd97; border-radius:6px; padding:20px 22px;
           box-shadow:4px 5px 0 rgba(51,48,42,.18);
           background-image: repeating-linear-gradient(0deg, transparent 0 27px, rgba(61,90,128,.13) 27px 28px); }
  .lista h2{margin:0 0 2px;font-size:20px}
  .lista .sub{font-family:ui-monospace,monospace;font-size:12px;color:#6b6252;margin-bottom:10px}
  textarea { width:100%; min-height:210px; font-family:ui-monospace,monospace; font-size:13px; line-height:1.5;
             background:rgba(255,255,255,.65); border:2px solid #8a7a5c; border-radius:8px; padding:12px; color:#33302a; }
  .acoes{display:flex;gap:10px;margin:12px 0 4px;flex-wrap:wrap}
  .acoes button{background:#2e6f6a;color:#fff8ec;border:3px solid #1f4c48;border-radius:999px;padding:9px 20px;font-size:15px;font-weight:bold}
  .acoes button.sec{background:#fff8ec;color:#33302a;border-color:#8a7a5c}
  .achado{border-left:6px solid #d9a441;background:rgba(255,248,236,.85);border-radius:0 8px 8px 0;
          padding:8px 12px;margin:10px 0;font-size:14.5px}
  .achado.alta{border-color:#b3261e}.achado.baixa{border-color:#5b7553}
  .achado b{font-size:15px}.achado .eco{font-family:ui-monospace,monospace;font-size:12px;color:#8a3324}
  .achado p{margin:3px 0 0}
  pre.sugerido{background:#26302c;color:#e7f0d8;border-radius:10px;padding:14px;overflow:auto;
               font-family:ui-monospace,monospace;font-size:12.5px;line-height:1.55;white-space:pre-wrap}
  .aviso{font-size:13px;font-style:italic;color:#6b6252}
  footer{padding:0 30px 26px;font-family:ui-monospace,monospace;font-size:12px;color:#6b6252}
</style>
</head>
<body>
<header>
  <div class="etiqueta"><b>ARA 773</b><span>DESTINO: IMAGEM LEVE · 127.0.0.1:7730</span></div>
  <div>
    <h1 style="margin:0">Docker Otimizador</h1>
    <p>Sua imagem é uma mala estourando o zíper. A gente dobra cada camada, tira o que não viaja e liga a bomba de vácuo.</p>
  </div>
</header>
<main>
  <section>
    <div class="mala">
      <div class="alca"></div>
      <div class="correia esq"></div><div class="correia dir"></div>
      <div class="forro">
        <div class="valvula" title="válvula do saco a vácuo"></div>
        <h2>Dentro da mala</h2>
        <div class="sub" id="sub-pilha">carregando a demo…</div>
        <div id="pilha"></div>
      </div>
    </div>
    <div class="rodinhas"><i></i><i></i></div>
    <div class="placar">
      <div class="cartao"><small>antes</small><b id="antes">—</b></div>
      <div class="cartao"><small>depois do vácuo</small><b id="depois">—</b></div>
      <div class="cartao"><small>economia</small><b id="economia">—</b></div>
      <div class="cartao"><small>nota da mala</small><b id="nota">—</b></div>
    </div>
    <button class="bomba" id="btn-vacuo">Ligar a bomba de vácuo</button>
  </section>
  <section class="lista">
    <h2>Lista de bagagem (seu Dockerfile)</h2>
    <div class="sub">cole, arrume e confira o que pesa — nada sai desta máquina</div>
    <textarea id="entrada" spellcheck="false">${DOCKERFILE_DEMO.replace(/</g, "&lt;")}</textarea>
    <label style="font-family:ui-monospace,monospace;font-size:12.5px">
      <input type="checkbox" id="tem-ignore"> tenho .dockerignore ao lado
    </label>
    <div class="acoes">
      <button id="btn-analisar">Arrumar a mala</button>
      <button class="sec" id="btn-demo">Voltar à demo</button>
    </div>
    <div id="achados"></div>
    <h3>Dockerfile otimizado sugerido</h3>
    <pre class="sugerido" id="sugerido">—</pre>
    <p class="aviso" id="aviso"></p>
  </section>
</main>
<footer>ARA 773 · local e privado · estimativa heurística, confira com docker images</footer>
<script>
const cores = ["#c2571b","#2e6f6a","#d9a441","#7a4a2b","#3d5a80","#8a3324","#5b7553","#b08968"];
const $ = (id) => document.getElementById(id);
let ultimo = null;
function desenhar(r){
  ultimo = r;
  const pilha = $("pilha"); pilha.innerHTML = ""; pilha.classList.remove("vacuo");
  $("btn-vacuo").textContent = "Ligar a bomba de vácuo";
  r.camadas.forEach((c,i)=>{
    const d = document.createElement("div"); d.className = "roupa";
    d.style.background = cores[i % cores.length];
    d.style.minHeight = Math.max(30, Math.min(74, 24 + c.tamanhoMB/4)) + "px";
    const esq = document.createElement("span"); esq.textContent = c.instrucao + " · " + c.resumo.replace(/^\\w+\\s*/,"");
    const dir = document.createElement("span"); dir.className = "mb"; dir.textContent = c.tamanhoMB + " MB";
    d.append(esq, dir); pilha.appendChild(d);
  });
  $("sub-pilha").textContent = "pilha " + r.pilha + " · " + r.estagios.length + " estágio(s) · " + r.camadas.length + " camadas dobradas";
  $("antes").textContent = r.totalMB + " MB";
  $("depois").textContent = r.otimizadoMB + " MB";
  $("economia").textContent = "−" + r.economiaMB + " MB (" + r.economiaPercent + "%)";
  $("nota").textContent = r.nota + "/100";
  const box = $("achados"); box.innerHTML = "<h3>O que está pesando (" + r.achados.length + ")</h3>";
  if (!r.achados.length) box.innerHTML += "<p>Mala enxuta: nenhum achado. Boa viagem!</p>";
  r.achados.forEach((a)=>{
    const d = document.createElement("div"); d.className = "achado " + a.severidade;
    const t = document.createElement("b"); t.textContent = "[" + a.severidade + "] " + a.titulo + (a.linha ? " (linha " + a.linha + ")" : "");
    const eco = document.createElement("span"); eco.className = "eco"; eco.textContent = a.economiaMB ? "  −" + a.economiaMB + " MB" : "";
    const p = document.createElement("p"); p.textContent = a.detalhe;
    d.append(t, eco, p); box.appendChild(d);
  });
  $("sugerido").textContent = r.dockerfileOtimizado;
  $("aviso").textContent = r.aviso;
}
async function demo(){ const r = await (await fetch("/api/demo")).json(); desenhar(r); }
$("btn-analisar").onclick = async () => {
  const r = await (await fetch("/api/analisar", { method:"POST", headers:{"Content-Type":"application/json"},
    body: JSON.stringify({ dockerfile: $("entrada").value, dockerignore: $("tem-ignore").checked }) })).json();
  desenhar(r);
};
$("btn-demo").onclick = demo;
$("btn-vacuo").onclick = () => {
  const pilha = $("pilha"); const ligado = pilha.classList.toggle("vacuo");
  $("btn-vacuo").textContent = ligado ? "Abrir a válvula (voltar ao tamanho)" : "Ligar a bomba de vácuo";
};
demo();
</script>
</body>
</html>
`;
}
