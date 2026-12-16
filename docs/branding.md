# 品牌与图标

显示名称统一为 **Clash**。Logo 为 **B3「闲章」(Craftsman Seal)**：右上角留白透气的方圆印框，内含一笔斜向架桥笔划与点印落款，融合独立软件的器物感与东方印章的克制留白。应用与彩色托盘图标采用 `#FFFFFF` 圆角底板（`rx = 22.17%`）配墨黑 `#1C1C1B` 印框笔划与朱砂红 `#C93B2B` 印点；标题栏左端采用无底板内联 SVG 标识（随浅色/深色主题自适应文字主色）。

## 设计规格

矢量原稿在 `design/logo/clash-seal.svg`（应用图标）与 `design/logo/clash-seal-mark.svg`（纯标识，支持 `currentColor`），完整对比预览在 `design/logo/brand-redesign-preview.html`。

- **256×256 坐标几何**：
  - 开口方圆印框：`M 220 104 V 180 A 40 40 0 0 1 180 220 H 76 A 40 40 0 0 1 36 180 V 76 A 40 40 0 0 1 76 36 H 152`，圆头描边宽 `22u`。
  - 斜向架桥笔划：`(82, 164)` 至 `(146, 92)`，圆头描边宽 `28u`。
  - 落款印点：中心 `(168, 160)`，半径 `20u`。
- **8× 超采样与小尺寸调优**：`scripts/generate-icons.py` 使用 8× 超采样与平滑等宽圆头描边渲染全部位图与 ICO 帧；在 `≤ 24px`（16 / 20 / 24px）极小尺寸下，自动提升占比与线宽（印框 `26u`、斜画 `32u`、印点半径 `24u`），保证 16×16 Windows 托盘与任务栏依然锐利。
- **标题栏标识**：使用内联 SVG，任意缩放都清晰；另保留 `32 / 48 / 64px` 三张精确渲染（`srcset` `1x / 1.5x / 2x`），适配 100%、150%、200% DPI 缩放。

## 生成

运行 `python scripts/generate-icons.py`（需要 Pillow）重建全部资源。ICO 的每一帧都是对应尺寸的独立渲染，而不是同一张大图缩放。

## 资源映射

| 用途 | 文件 |
| --- | --- |
| README 与文档 | `src/assets/image/logo.png`（1024px） |
| 标题栏品牌图 | `src/components/layout/brand-mark.tsx` 内联无底板 SVG（基于 `design/logo/clash-seal-mark.svg`，`brand-icon@*.png` 仅保留静态备份） |
| 浏览器图标 | `src/assets/image/logo.ico` |
| Windows 应用、安装器与快捷方式 | `src-tauri/icons/icon.ico` |
| macOS 应用 | `src-tauri/icons/icon.icns` |
| 通用尺寸与 Windows 磁贴 | `src-tauri/icons/*.png` |
| 普通 / 系统代理 / TUN 托盘 | `src-tauri/icons/tray-icon.ico`、`tray-icon-sys.ico`、`tray-icon-tun.ico`（统一使用与主图标一致的闲章图标，朱砂红 `#C93B2B` 圆形印点） |
| macOS 单色托盘 | `tray-icon-*-mono*.ico`，统一纯黑圆形印点 |

托盘在普通、系统代理和 TUN 模式下保持同一枚闲章视觉标识，不再用不同颜色或几何形状切换托盘图标；彩色托盘带白色底板，在浅色与深色任务栏上都清晰。单色版本只在 macOS 使用。托盘 PNG 原稿在 `src/assets/image/tray-*.png`。用户自定义托盘图标的优先级保持原样。

ICO 编码要求：内嵌 PNG 必须使用 RGBA（PNG color type 6）。`pnpm test` 会检查全部应用与托盘 ICO 的每个图像帧，防止 Tauri 解码报错。

## 保留的内部名称

`clash-verge` 可执行文件、系统服务、应用标识、配置目录、协议和历史迁移字符串保留兼容性。原作者、第三方依赖和历史记录中的名称保留真实归属。

界面导航使用无底板内联 SVG 闲章标识，1024px 的 `logo.png` 只用于 README 与文档，避免导航加载大图。

macOS 的产品名覆盖项同步为 Clash；DMG 使用系统默认背景。原生窗口初始标题、托盘提示、系统通知和界面文案也统一使用 Clash。

Windows 安装时使用带版本号的独立 ICO 刷新本应用的既有快捷方式图标，避免 Explorer 继续显示旧缓存；安装目录、EXE 名称和用户数据目录不变。
