#!/usr/bin/env python3
"""Gera assets/print.png e assets/demo.gif do ARA 773 com PIL.

Cena: mala de viagem aberta, camadas como roupas dobradas empilhadas,
válvula de vácuo e a pilha encolhendo (animação do demo.gif).
"""
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

RAIZ = Path(__file__).resolve().parent.parent
ASSETS = RAIZ / "assets"

FUNDO = (233, 223, 201)
MALA = (46, 111, 106)
MALA_ESCURA = (31, 76, 72)
FORRO = (246, 238, 218)
CORREIA = (194, 87, 27)
TINTA = (51, 48, 42)
CREME = (255, 248, 236)
ROUPAS = [
    ("FROM node:latest", "350 MB", (194, 87, 27)),
    ("COPY . .", "35 MB", (46, 111, 106)),
    ("RUN apt-get update", "37 MB", (217, 164, 65)),
    ("RUN apt-get install …", "190 MB", (122, 74, 43)),
    ("RUN npm install", "122 MB", (61, 90, 128)),
    ("ADD config.json", "3 MB", (138, 51, 36)),
]


def fonte(tamanho, negrito=False):
    candidatos = [
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf" if negrito
        else "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
        "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
    ]
    for c in candidatos:
        try:
            return ImageFont.truetype(c, tamanho)
        except OSError:
            continue
    return ImageFont.load_default()


def cena(escala_pilha=1.0, rotulo="antes: 737 MB", largura=1200, altura=675):
    img = Image.new("RGB", (largura, altura), FUNDO)
    d = ImageDraw.Draw(img)
    for y in range(0, altura, 28):
        d.line([(0, y), (largura, y)], fill=(222, 209, 180), width=1)

    # Etiqueta de bagagem
    d.rounded_rectangle([48, 36, 430, 128], 12, fill=CREME, outline=(138, 51, 36), width=3)
    d.text((72, 48), "ARA 773", font=fonte(44, True), fill=TINTA)
    d.text((74, 100), "DESTINO: IMAGEM LEVE", font=fonte(17), fill=(138, 51, 36))
    d.text((470, 52), "Docker Otimizador", font=fonte(40, True), fill=TINTA)
    d.text((472, 102), "camadas dobradas, cache e multi-stage — mala a vácuo",
           font=fonte(20), fill=(107, 98, 82))

    # Mala
    mx0, my0, mx1, my1 = 90, 190, 760, 610
    d.arc([300, 128, 550, 230], 180, 360, fill=(91, 58, 34), width=20)
    d.rounded_rectangle([mx0, my0, mx1, my1], 34, fill=MALA, outline=MALA_ESCURA, width=7)
    d.rounded_rectangle([mx0 + 18, my0 + 18, mx1 - 18, my1 - 18], 26, outline=(217, 201, 163), width=3)
    for cx in (mx0 + 70, mx1 - 104):
        d.rectangle([cx, my0, cx + 34, my1], fill=CORREIA)
    # Forro
    fx0, fy0, fx1, fy1 = mx0 + 130, my0 + 34, mx1 - 130, my1 - 30
    d.rounded_rectangle([fx0, fy0, fx1, fy1], 16, fill=FORRO)
    d.text((fx0 + 22, fy0 + 14), "Dentro da mala", font=fonte(24, True), fill=TINTA)

    # Pilha de roupas (camadas), encolhendo com o vácuo
    base_y = fy1 - 18
    alturas = [58, 30, 32, 48, 42, 28]
    y = base_y
    for (nome, mb, cor), h in zip(ROUPAS, alturas):
        hh = max(16, int(h * escala_pilha))
        y -= hh + 6
        d.rounded_rectangle([fx0 + 22, y, fx1 - 22, y + hh], 10, fill=cor, outline=TINTA, width=2)
        if hh >= 30:
            d.text((fx0 + 38, y + hh // 2 - 11), nome, font=fonte(19), fill=CREME)
            tw = d.textlength(mb, font=fonte(19, True))
            d.text((fx1 - 38 - tw, y + hh // 2 - 11), mb, font=fonte(19, True), fill=CREME)
    # Válvula do vácuo
    vx, vy = mx1 - 52, my0 + 56
    d.ellipse([vx - 27, vy - 27, vx + 27, vy + 27], fill=(185, 172, 143), outline=TINTA, width=5)
    d.ellipse([vx - 9, vy - 9, vx + 9, vy + 9], fill=CREME, outline=TINTA, width=3)
    # Rodinhas
    for rx in (mx0 + 90, mx1 - 120):
        d.ellipse([rx, my1 - 4, rx + 44, my1 + 40], fill=TINTA)

    # Cartões do placar
    cartoes = [("ANTES", "737 MB"), ("DEPOIS DO VÁCUO", "262 MB"),
               ("ECONOMIA", "-475 MB (64%)"), ("NOTA DA MALA", "16/100")]
    cy = 205
    for titulo, valor in cartoes:
        d.rounded_rectangle([820, cy, 1140, cy + 86], 12, fill=CREME, outline=(138, 122, 92), width=3)
        d.text((844, cy + 12), titulo, font=fonte(16), fill=(107, 98, 82))
        d.text((844, cy + 36), valor, font=fonte(34, True), fill=TINTA)
        cy += 104
    d.rounded_rectangle([820, cy + 2, 1140, cy + 58], 28, fill=CORREIA, outline=(124, 53, 16), width=3)
    texto = rotulo
    tw = d.textlength(texto, font=fonte(22, True))
    d.text((980 - tw / 2, cy + 16), texto, font=fonte(22, True), fill=CREME)
    return img


def main():
    ASSETS.mkdir(exist_ok=True)
    cena(1.0, "ligar a bomba de vácuo").save(ASSETS / "print.png")

    quadros = []
    passos = 14
    for i in range(passos + 1):
        t = i / passos
        escala = 1.0 - 0.62 * (t * t * (3 - 2 * t))  # suaviza (smoothstep)
        mb = round(737 - 475 * t)
        rotulo = "vácuo ligado…" if i < passos else "262 MB — boa viagem!"
        quadro = cena(escala, rotulo, 960, 540).resize((960, 540))
        quadros.append(quadro)
    quadros += [quadros[-1]] * 6 + [quadros[0]] * 4
    quadros[0].save(
        ASSETS / "demo.gif", save_all=True, append_images=quadros[1:],
        duration=110, loop=0, optimize=True,
    )
    print("assets/print.png e assets/demo.gif gerados")


if __name__ == "__main__":
    main()
