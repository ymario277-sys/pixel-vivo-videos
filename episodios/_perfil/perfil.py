#!/usr/bin/env python3
"""Foto de perfil: recorta o quadrado do meio da capa 1080x1920 e põe o anel amarelo (cantos amarelos, para o corte redondo nunca mostrar sobra).
Uso: python3 episodios/_perfil/perfil.py entrada.jpg saida.jpg"""
import sys
from PIL import Image, ImageDraw
a = Image.open(sys.argv[1]).convert('RGB').crop((0, 420, 1080, 1500)); n, larg, S = 1080, 38, 4
m = Image.new('L', (n * S, n * S), 0); ImageDraw.Draw(m).ellipse((larg * S, larg * S, (n - larg) * S - 1, (n - larg) * S - 1), fill=255)
b = Image.new('RGB', (n, n), '#ffd21f'); b.paste(a, (0, 0), m.resize((n, n), Image.LANCZOS)); b.save(sys.argv[2], quality=95, subsampling=0)
