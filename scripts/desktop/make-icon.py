"""
Draws Alfred's app icon (the orb on a dark rounded square) as a 1024x1024 PNG.

Pure Python standard library: no Pillow needed. Run:
    python3 scripts/desktop/make-icon.py scripts/desktop/alfred-icon.png

The result is committed to the repo, so you only need this script if you want
to change the icon's design.
"""
import math
import struct
import sys
import zlib

SIZE = 1024
ORB_COLORS = [(0x39, 0x87, 0xE5), (0x90, 0x85, 0xE9), (0x1B, 0xAF, 0x7A)]  # matches --orb-a/b/c


def smoothstep(e0, e1, x):
    t = max(0.0, min(1.0, (x - e0) / (e1 - e0)))
    return t * t * (3 - 2 * t)


def rounded_rect_sdf(px, py, cx, cy, half, radius):
    qx = abs(px - cx) - (half - radius)
    qy = abs(py - cy) - (half - radius)
    outside = math.hypot(max(qx, 0.0), max(qy, 0.0))
    inside = min(max(qx, qy), 0.0)
    return outside + inside - radius


def conic(angle):
    """Colour at an angle (radians, 0 = top, clockwise) around the orb."""
    t = (angle / (2 * math.pi)) % 1.0
    seg = t * len(ORB_COLORS)
    i = int(seg)
    f = seg - i
    f = f * f * (3 - 2 * f)
    a = ORB_COLORS[i % len(ORB_COLORS)]
    b = ORB_COLORS[(i + 1) % len(ORB_COLORS)]
    return tuple(a[k] + (b[k] - a[k]) * f for k in range(3))


def blend(dst, src, alpha):
    return tuple(dst[k] * (1 - alpha) + src[k] * alpha for k in range(3))


def render():
    c = SIZE / 2
    half = 412  # Apple icon grid: 824px tile inside a 1024px canvas
    radius = 185
    orb_r = 255
    rows = []
    for y in range(SIZE):
        row = bytearray()
        for x in range(SIZE):
            px, py = x + 0.5, y + 0.5
            d_tile = rounded_rect_sdf(px, py, c, c, half, radius)
            # Soft drop shadow under the tile.
            d_shadow = rounded_rect_sdf(px, py, c, c + 14, half, radius)
            shadow_a = 0.38 * (1 - smoothstep(-6, 28, d_shadow))
            tile_a = max(0.0, min(1.0, 0.5 - d_tile))
            if tile_a <= 0 and shadow_a <= 0.002:
                row += b"\x00\x00\x00\x00"
                continue

            # Tile background: vertical gradient with a soft glow behind the orb.
            t = py / SIZE
            col = (27 + (10 - 27) * t, 27 + (10 - 27) * t, 34 + (14 - 34) * t)
            dist = math.hypot(px - c, py - c)
            glow = 0.55 * (1 - smoothstep(orb_r * 0.9, orb_r * 1.75, dist))
            col = blend(col, (0x39, 0x87, 0xE5), glow * 0.45)
            # Subtle highlight along the top edge of the tile.
            col = blend(col, (255, 255, 255), 0.06 * (1 - smoothstep(-40, -2, d_tile)) * (1 - t))

            # The orb.
            if dist < orb_r + 1:
                angle = math.atan2(px - c, -(py - c)) - 0.35
                orb = conic(angle)
                rx = (px - (c - orb_r * 0.36)) / orb_r
                ry = (py - (c - orb_r * 0.44)) / orb_r
                highlight = max(0.0, 1 - math.hypot(rx, ry) / 0.62) ** 1.5
                orb = blend(orb, (255, 255, 255), min(0.85, highlight * 0.9))
                sx = (px - (c + orb_r * 0.4)) / orb_r
                sy = (py - (c + orb_r * 0.5)) / orb_r
                shade = max(0.0, 1 - math.hypot(sx, sy) / 0.6)
                orb = blend(orb, (0, 0, 0), shade * 0.28)
                orb_a = max(0.0, min(1.0, orb_r - dist + 0.5))
                col = blend(col, orb, orb_a)

            if tile_a > 0:
                a = tile_a + shadow_a * (1 - tile_a)
                r, g, b = (v * tile_a / a for v in col) if a else (0, 0, 0)
                row += bytes((int(r), int(g), int(b), int(a * 255)))
            else:
                row += bytes((0, 0, 0, int(shadow_a * 255)))
        rows.append(bytes(row))
    return rows


def write_png(path, rows):
    raw = b"".join(b"\x00" + r for r in rows)
    def chunk(kind, data):
        body = kind + data
        return struct.pack(">I", len(data)) + body + struct.pack(">I", zlib.crc32(body) & 0xFFFFFFFF)
    png = b"\x89PNG\r\n\x1a\n"
    png += chunk(b"IHDR", struct.pack(">IIBBBBB", SIZE, SIZE, 8, 6, 0, 0, 0))
    png += chunk(b"IDAT", zlib.compress(raw, 9))
    png += chunk(b"IEND", b"")
    with open(path, "wb") as f:
        f.write(png)


if __name__ == "__main__":
    out = sys.argv[1] if len(sys.argv) > 1 else "alfred-icon.png"
    write_png(out, render())
    print(f"Wrote {out}")
