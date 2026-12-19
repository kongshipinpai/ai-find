# -*- coding: utf-8 -*-
"""孔爱-AI观测站 · 蓝粉渐变图标生成（无外部素材依赖）"""
from PIL import Image, ImageDraw
import os

OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'build')
os.makedirs(OUT, exist_ok=True)
S = 256

img = Image.new('RGBA', (S, S), (0, 0, 0, 0))
px = img.load()
# 对角蓝粉渐变 #3E9BE8 -> #F28CC0
for y in range(S):
    for x in range(S):
        t = (x + y) / (2 * (S - 1))
        r = int(0x3E + (0xF2 - 0x3E) * t)
        g = int(0x9B + (0x8C - 0x9B) * t)
        b = int(0xE8 + (0xC0 - 0xE8) * t)
        px[x, y] = (r, g, b, 255)

# 圆角外形
mask = Image.new('L', (S, S), 0)
ImageDraw.Draw(mask).rounded_rectangle([0, 0, S - 1, S - 1], radius=56, fill=255)
img.putalpha(mask)

d = ImageDraw.Draw(img, 'RGBA')
# 白色半透明卡片
d.rounded_rectangle([40, 56, 216, 208], radius=22, fill=(255, 255, 255, 238))
# 上升柱状图（蓝→粉）
bars = [(62, 120, 84, 152), (101, 96, 123, 152), (140, 76, 162, 152), (179, 54, 201, 152)]
for i, (x0, y0, x1, y1) in enumerate(bars):
    c = (62, 155, 232, 255) if i % 2 == 0 else (242, 140, 192, 255)
    d.rounded_rectangle([x0, y0, x1, y1], radius=6, fill=c)
# 顶部一颗星（观测 / 星标）
cx, cy, R, r = 128, 36, 17, 7
pts = []
import math
for i in range(10):
    ang = math.pi / 2 + i * math.pi / 5
    rad = R if i % 2 == 0 else r
    pts.append((cx + rad * math.cos(ang), cy - rad * math.sin(ang)))
d.polygon(pts, fill=(255, 255, 255, 255))

png = os.path.join(OUT, 'icon.png')
ico = os.path.join(OUT, 'icon.ico')
img.save(png)
img.save(ico, sizes=[(256, 256), (128, 128), (64, 64), (48, 48), (32, 32), (16, 16)])
print('ICON_OK', png, os.path.getsize(png), ico, os.path.getsize(ico))
