# Changelog

## 1.0.0 — 2026-12-16

- Parser de Dockerfile (FROM/RUN/COPY/ADD/ENV/ARG/USER/WORKDIR/EXPOSE/CMD/ENTRYPOINT, continuações).
- Regras: base pesada/latest, apt sem limpeza/recommends, cache quebrado por COPY ., sem multi-stage, root, ADD vs COPY, RUNs separadas, .dockerignore ausente, cache do pip.
- Estimativa heurística rotulada de tamanho, economia potencial, nota e Dockerfile multi-stage sugerido.
- Interface mala de viagem a vácuo em 127.0.0.1:7730, CLI e API JSON.
