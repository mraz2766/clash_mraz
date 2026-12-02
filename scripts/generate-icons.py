"""生成「闲章 (Craftsman Seal · B3)」品牌资源：应用图标、Windows/macOS 图标、托盘图标与侧栏品牌图。

图形定义在 256×256 矢量坐标（与 design/logo/clash-seal.svg 及 clash-seal-mark.svg 一致）。
使用 8× 超采样与平滑等宽圆头描边渲染，并对 ≤24px 极小尺寸（16 / 20 / 24px）进行光学加粗调优。
运行：
    python scripts/generate-icons.py      # 需要 Pillow
"""
import math
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
ASSETS = ROOT / 'src/assets/image'
ICONS = ROOT / 'src-tauri/icons'
ICO_SIZES = [16, 20, 24, 32, 48, 64, 128, 256]
SUPERSAMPLE = 8
TILE_RADIUS = 0.2217

WHITE = '#FFFFFF'
TILE_EDGE = '#E3E3E1'
SUMI = '#1C1C1B'
VERMILION = '#C93B2B'
COMMON_BLUE = '#2F6FDE'
SYS_PROXY = '#1E9E5A'
TUN = '#7C4DDB'
INK = '#000000'


def build_seal_frame_points(arc_steps: int = 36):
    """Sample the open squircle seal frame on a 256×256 grid."""
    pts = [(220.0, 104.0), (220.0, 180.0)]
    # Bottom-right corner arc: center (180, 180), r=40, 0 -> pi/2
    for i in range(1, arc_steps + 1):
        a = (math.pi / 2) * (i / arc_steps)
        pts.append((180.0 + 40.0 * math.cos(a), 180.0 + 40.0 * math.sin(a)))
    pts.append((76.0, 220.0))
    # Bottom-left corner arc: center (76, 180), r=40, pi/2 -> pi
    for i in range(1, arc_steps + 1):
        a = math.pi / 2 + (math.pi / 2) * (i / arc_steps)
        pts.append((76.0 + 40.0 * math.cos(a), 180.0 + 40.0 * math.sin(a)))
    pts.append((36.0, 76.0))
    # Top-left corner arc: center (76, 76), r=40, pi -> 3*pi/2
    for i in range(1, arc_steps + 1):
        a = math.pi + (math.pi / 2) * (i / arc_steps)
        pts.append((76.0 + 40.0 * math.cos(a), 76.0 + 40.0 * math.sin(a)))
    pts.append((152.0, 36.0))
    return pts


FRAME_POINTS = build_seal_frame_points()


def draw_round_segment(draw: ImageDraw.ImageDraw, p1, p2, width: float, color: str):
    """Draw a constant-width segment with exact semicircular endcaps."""
    x1, y1 = p1
    x2, y2 = p2
    dx, dy = x2 - x1, y2 - y1
    length = math.hypot(dx, dy)
    r = width / 2.0
    if length > 1e-6:
        nx, ny = -dy / length * r, dx / length * r
        draw.polygon(
            [
                (x1 + nx, y1 + ny),
                (x2 + nx, y2 + ny),
                (x2 - nx, y2 - ny),
                (x1 - nx, y1 - ny),
            ],
            fill=color,
        )
    draw.ellipse((x1 - r, y1 - r, x1 + r, y1 + r), fill=color)
    draw.ellipse((x2 - r, y2 - r, x2 + r, y2 + r), fill=color)


def draw_round_polyline(draw: ImageDraw.ImageDraw, points, width: float, color: str):
    """Draw a smooth round-capped polyline from densely sampled points."""
    r = width / 2.0
    for i in range(len(points) - 1):
        x1, y1 = points[i]
        x2, y2 = points[i + 1]
        dx, dy = x2 - x1, y2 - y1
        length = math.hypot(dx, dy)
        if length > 1e-6:
            nx, ny = -dy / length * r, dx / length * r
            draw.polygon(
                [
                    (x1 + nx, y1 + ny),
                    (x2 + nx, y2 + ny),
                    (x2 - nx, y2 - ny),
                    (x1 - nx, y1 - ny),
                ],
                fill=color,
            )
    for px, py in points:
        draw.ellipse((px - r, py - r, px + r, py + r), fill=color)


def draw_dot_shape(draw: ImageDraw.ImageDraw, center, r: float, shape: str, color: str):
    """Draw the signature seal node (circle, plus, or rounded square)."""
    cx, cy = center
    if shape == 'dot':
        draw.ellipse((cx - r, cy - r, cx + r, cy + r), fill=color)
    elif shape == 'plus':
        arm = r * 1.12
        thickness = r * 0.78
        draw_round_segment(draw, (cx - arm, cy), (cx + arm, cy), thickness, color)
        draw_round_segment(draw, (cx, cy - arm), (cx, cy + arm), thickness, color)
    elif shape == 'square':
        half = r * 0.94
        radius = r * 0.28
        draw.rounded_rectangle((cx - half, cy - half, cx + half, cy + half), radius=radius, fill=color)
    else:
        raise ValueError(f'Unknown shape: {shape}')


def tile_canvas(canvas: int, fill: str, edge: str | None = None) -> Image.Image:
    image = Image.new('RGBA', (canvas, canvas), (0, 0, 0, 0))
    width = max(1, round(canvas * 0.004)) if edge else 0
    ImageDraw.Draw(image).rounded_rectangle(
        (0, 0, canvas - 1, canvas - 1),
        radius=canvas * TILE_RADIUS,
        fill=fill,
        outline=edge,
        width=width,
    )
    return image


def render(
    size: int,
    *,
    tile: str | None = None,
    edge: str | None = None,
    ink: str = SUMI,
    dot_color: str = VERMILION,
    shape: str = 'dot',
    fill_ratio: float | None = None,
) -> Image.Image:
    """Render B3 Craftsman Seal at exact size using 8x supersampling and small-size optical tuning."""
    canvas = size * SUPERSAMPLE
    image = tile_canvas(canvas, tile, edge) if tile else Image.new('RGBA', (canvas, canvas), (0, 0, 0, 0))
    draw = ImageDraw.Draw(image)

    small = size <= 24
    if fill_ratio is None:
        ratio = (0.84 if tile else 0.94) if small else (0.78 if tile else 0.88)
    else:
        ratio = fill_ratio

    frame_sw = 26.0 if small else 22.0
    slash_sw = 32.0 if small else 28.0
    dot_r = 24.0 if small else 20.0

    scale = (canvas * ratio) / 256.0
    offset = (canvas - 256.0 * scale) / 2.0

    def tx(pt):
        return (offset + pt[0] * scale, offset + pt[1] * scale)

    frame_pts = [tx(pt) for pt in FRAME_POINTS]
    draw_round_polyline(draw, frame_pts, frame_sw * scale, ink)
    draw_round_segment(draw, tx((82.0, 164.0)), tx((146.0, 92.0)), slash_sw * scale, ink)
    draw_dot_shape(draw, tx((168.0, 160.0)), dot_r * scale, shape, dot_color)

    return image.resize((size, size), Image.Resampling.LANCZOS).convert('RGBA')


def app_icon(size: int) -> Image.Image:
    return render(size, tile=WHITE, edge=TILE_EDGE if size >= 32 else None, ink=SUMI, dot_color=VERMILION)


def save_ico(path: Path, factory):
    images = [factory(size) for size in ICO_SIZES]
    images[-1].save(path, format='ICO', bitmap_format='png', sizes=[(s, s) for s in ICO_SIZES], append_images=images[:-1])


# Application icon, installer icon, Windows tiles, macOS bundle icon and sidebar.
master = app_icon(1024)
master.save(ASSETS / 'logo.png')
# Sidebar: exact renders for 100% / 150% / 200% scaling.
for scale, size in (('1x', 32), ('1.5x', 48), ('2x', 64)):
    app_icon(size).save(ASSETS / f'brand-icon@{scale}.png')
for destination in ICONS.glob('*.png'):
    with Image.open(destination) as previous:
        size = previous.size[0]
    app_icon(size).save(destination)
save_ico(ICONS / 'icon.ico', app_icon)
save_ico(ASSETS / 'logo.ico', app_icon)
master.save(ICONS / 'icon.icns')

# Colour tray icons: sumi ink frame on white tile; dot colour and shape mark the state.
tray_states = {
    'common': {'dot_color': COMMON_BLUE, 'shape': 'dot'},
    'sys': {'dot_color': SYS_PROXY, 'shape': 'plus'},
    'tun': {'dot_color': TUN, 'shape': 'square'},
}
for kind, state in tray_states.items():
    def factory(size, state=state):
        return render(
            size,
            tile=WHITE,
            edge=TILE_EDGE if size >= 32 else None,
            ink=SUMI,
            dot_color=state['dot_color'],
            shape=state['shape'],
        )

    name = 'tray-icon.ico' if kind == 'common' else f'tray-icon-{kind}.ico'
    save_ico(ICONS / name, factory)
    if kind != 'common':
        factory(256).save(ASSETS / f'tray-{kind}.png')

# macOS template icons: pure black ink only, same node shapes.
for kind, state in tray_states.items():
    def factory(size, shape=state['shape']):
        return render(size, ink=INK, dot_color=INK, shape=shape)

    asset_name = 'tray-mono.png' if kind == 'common' else f'tray-{kind}-mono.png'
    icon_name = 'tray-icon-mono.ico' if kind == 'common' else f'tray-icon-{kind}-mono.ico'
    factory(256).save(ASSETS / asset_name)
    save_ico(ICONS / icon_name, factory)
    if kind != 'common':
        save_ico(ICONS / f'tray-icon-{kind}-mono-new.ico', factory)

print('B3 Craftsman Seal app, Windows, macOS, tray and sidebar icons generated.')
