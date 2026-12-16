<p align="center">
  <img src="src/assets/image/logo.png" width="96" alt="Clash" />
</p>

<h1 align="center">Clash</h1>

<p align="center">一个安静、清晰的 Windows 桌面代理客户端</p>

<p align="center">
  <a href="https://github.com/mraz2766/clash_mraz/releases">下载</a> ·
  <a href="#安装">安装</a> ·
  <a href="#新电脑快速上手">新电脑快速上手</a> ·
  <a href="#第一次使用">第一次使用</a> ·
  <a href="#从源码构建">从源码构建</a> ·
  <a href="docs/usage.md">使用说明</a>
</p>

<br />

| 浅色 | 深色 |
| --- | --- |
| ![浅色首页](docs/preview_light.jpg) | ![深色首页](docs/preview_dark.jpg) |

基于 [Clash Verge Rev](https://github.com/clash-verge-rev/clash-verge-rev) 二次开发，内核为 [Mihomo](https://github.com/MetaCubeX/mihomo)。代理能力与上游一致，界面重新设计，彩色风格跟随出口所在地区换色，经典风格只用黑白灰，可在“设置 → 外观 → 界面风格”切换。

本项目不提供任何代理订阅。

## 系统要求

- Windows 10 / 11，64 位（x64）。
- WebView2 运行时：Windows 11 自带；Windows 10 若未安装，安装程序会自动下载。
- 使用虚拟网卡（TUN）模式时，需要管理员权限安装一次后台服务。

## 安装

1. 打开 [Releases](https://github.com/mraz2766/clash_mraz/releases)，下载 `Clash_<版本>_x64-setup.exe`。
2. 双击运行，按向导完成安装。
3. 升级时直接运行新版安装包覆盖安装，订阅与设置会保留，不需要先卸载。

卸载请使用 Windows **设置 → 应用 → 已安装的应用**。

> 应用内自动更新仍指向上游项目，会把界面换回原版。请从本仓库手动下载新版本覆盖安装。

## 新电脑快速上手

换新电脑时，按下面 4 步即可恢复完整配置（仓库内仅包含通用规则与 DNS 预设，不含个人订阅链接或节点密钥）：

1. **安装 Clash**：从 [Releases](https://github.com/mraz2766/clash_mraz/releases) 下载安装，或按下方 [从源码构建](#从源码构建) 本地打包安装。
2. **导入订阅并安装 TUN 服务**：首次打开 Clash 后，在 **订阅** 页导入你的订阅链接并设为 **正在使用**；回到 **出口** 页打开 **虚拟网卡模式（TUN）** 并完成一次管理员后台服务安装，保持 **系统代理** 关闭。
3. **一键应用规则与 DNS 预设**：在本仓库根目录打开 PowerShell，执行：

   ```powershell
   powershell -ExecutionPolicy Bypass -File scripts\apply-config.ps1
   ```

   脚本会自动备份目标目录中已有的 `dns_config.yaml`、`config.yaml`、`verge.yaml` 与 `profiles\` 扩展文件，写入最新预设，并自动重启 Clash 生效。如需仅写入配置不重启，可加上 `-NoRestart`。
4. **选节点即可使用**：回到 **出口** 页，在 **🚀 节点选择** 中点选出口节点，确认节点上方的代理模式为 **规则**。

### 预设包含什么

| 文件 | 作用 |
| --- | --- |
| [presets/Script.js](presets/Script.js) | 7 层去重分流规则：国内常用站点/CDN 直连，AI、开发与海外服务走 **🚀 节点选择**，含 WebRTC UDP 防泄露规则 |
| [presets/dns_config.yaml](presets/dns_config.yaml) | 防泄露 + 国内满速 DNS：`fake-ip` + 代理 DoH `nameserver`（防海外/测泄露请求泄露）+ 纯 IP 加密 DoH `direct-nameserver`（国内直连走就近 CDN，无明文 53 端口请求） |
| [presets/Merge.yaml](presets/Merge.yaml) | 通用内核增强项：`tcp-concurrent`、严格进程匹配、GeoData 自动更新与流量嗅探（Sniffer） |
| [presets/config.yaml](presets/config.yaml) | 通用核心基础项：`mode: rule`、`ipv6: false`、TUN 参数与 `x-verge-browser-webrtc` / `x-verge-tuic-resolvers` |

- **纯 TUN 模式优先**：默认开启 **虚拟网卡模式（TUN）**、关闭 **系统代理**，全机流量与 53 端口 DNS 统一由 Mihomo 接管，同时让 WebRTC UDP 防泄露规则生效。
- **两全 DNS 策略**：海外与未归类域名通过代理问 `1.1.1.1` / `8.8.8.8` DoH；明确直连的国内流量由 `direct-nameserver` 通过纯 IP DoH（`223.5.5.5` / `223.6.6.6` / `1.12.12.12`）解析，既不泄露 DNS 也不拖慢国内网站。
- **安全可重复执行**：`apply-config.ps1` 合并 `config.yaml` 与 `verge.yaml` 时会保留本机独有的控制管道、密钥与个人界面偏好，并在每次执行前自动备份到 `%APPDATA%\io.github.clash-verge-rev.clash-verge-rev\preset-backup-*`。

## 第一次使用

如果不使用上方的一键预设脚本，也可按默认方式手动完成初始化：

**1. 导入订阅。** 打开上方的 **订阅**，把订阅链接粘贴到输入框，点击 **导入**。导入后点击订阅卡片，把它设为当前使用；卡片上会显示 **正在使用**。本地 YAML 配置可以点 **新建** 添加。

**2. 选择节点。** 回到 **出口** 页，左侧色块里的大字就是当前出口节点。

- 右侧按地区列出全部节点，最快的在前，点一下就能切换；右键可以查看详情。
- 点 **全部测速** 重新测一遍延迟，超时的节点显示为红色。
- 点标题 **节点选择 ⌄**，可以改看其他代理组。

**3. 开启代理。** 出口页右上角有两个开关：

| 开关 | 作用 | 适合 |
| --- | --- | --- |
| **系统代理** | 设置 Windows 系统代理，浏览器等遵循系统设置的程序会走代理 | 日常浏览，开箱即用 |
| **虚拟网卡模式**（TUN） | 创建虚拟网卡接管全部流量，包括不支持代理设置的程序和游戏 | 命令行工具、游戏、UWP 应用 |

第一次开启虚拟网卡模式时，下方会显示黄色的 **需要安装服务**。打开开关后按提示安装服务，会弹出一次管理员授权。安装后可以正常开关，以后不需要再次授权。点开关左侧的文字可以打开详细设置。

**4. 选择模式。** 出口页上方的 **规则 / 全局 / 直连** 决定流量怎么走：

- **规则**：按订阅里的规则分流（推荐）。
- **全局**：所有流量走选中的节点。
- **直连**：全部直连，相当于临时关闭代理。

关闭窗口后 Clash 会留在任务栏托盘继续运行，右键托盘图标可以快速开关代理或退出。

## 日常操作

| 想做的事 | 在哪里 |
| --- | --- |
| 更新订阅 | **出口** 页左下角的 **更新**，或 **订阅** 页右上角的 **更新所有订阅** |
| 切换节点 | **出口** 页：点节点即可切换；点标题或下方的“其他代理组”换组，方向键可以移动 |
| 查看某个网站走了哪个节点 | **出口** 页右侧 **⋯ → 查网站走哪个出口**（先在浏览器访问该网站） |
| 查看或断开连接 | **连接** 页 |
| 排查问题 | **日志** 页；**出口** 页底部 **诊断信息** 有网站测试、IP 与系统信息 |
| 开机自启、语言、主题 | **设置**，按分类查找，或直接在搜索框输入 |
| 降低后台占用 | **出口** 页右侧 **⋯ → 轻量模式**，窗口关闭后只保留内核与托盘 |

### 快捷键

| 快捷键 | 作用 |
| --- | --- |
| `Ctrl + K` | 命令面板：搜索节点、切换模式与订阅、开关系统代理和虚拟网卡 |
| `Ctrl + ,` | 打开设置 |
| `Ctrl + 1` … `Ctrl + 7` | 按标题栏顺序切换页面，最后一个是设置 |

在输入框、编辑器和弹窗里，这些快捷键不会生效，不影响正常输入。

## 常见问题

**开了系统代理，某些程序还是连不上？** 有些程序不读取系统代理设置，比如很多命令行工具、游戏和 UWP 应用。改用虚拟网卡模式，或在 **设置 → 网络** 里使用 UWP 工具解除回环限制。

**虚拟网卡一直显示「需要安装服务」？** 打开开关，在弹出的提示里安装服务，并允许管理员授权。安全软件拦截时，请放行 Clash 的服务程序后重试。

**配置和日志存放在哪里？** `%APPDATA%\io.github.clash-verge-rev.clash-verge-rev`。为了兼容已有配置和服务，内部目录、服务名与可执行文件名沿用上游名称。

**能和原版 Clash Verge Rev 同时运行吗？** 不能。两者共用内部标识和服务，请先退出另一个。

**想用 Windows 自带的标题栏？** 在 **设置 → 外观 → 界面设置** 里打开系统标题栏。左上角的 Logo 用 **设置 → 外观 → 显示 Logo** 控制。

更多说明见 [使用说明与常见问题](docs/usage.md)。

## 从源码构建

在 Windows 上，一条命令就能完成环境准备、构建和安装。

1. 获取源码：

   ```powershell
   git clone https://github.com/mraz2766/clash_mraz.git
   cd clash_mraz
   ```

   也可以在仓库页面选择 **Code → Download ZIP**，解压后进入目录。

2. 在源码目录打开 PowerShell，运行：

   ```powershell
   powershell -ExecutionPolicy Bypass -File scripts\build-windows.ps1 -InstallTools
   ```

3. 构建完成后会打开安装向导，按提示安装即可。

脚本会检查 Node.js、Rust、Visual Studio C++ 构建工具和 pnpm，然后安装依赖并打包。加上 `-InstallTools` 后，缺少的工具会通过 winget 自动安装，期间会弹出安装程序和管理员授权；工具已装好时可以省略。首次构建需要联网，耗时较长。

| 参数 | 作用 |
| --- | --- |
| `-InstallTools` | 缺少构建工具时自动安装 |
| `-Install` | 构建后直接覆盖安装并重启 Clash，保留配置与快捷方式 |
| `-NoLaunch` | 只生成安装包，不打开安装向导 |
| `-Release` | 使用正式配置构建，耗时更长 |

安装包会输出到 `releases\Clash_<版本>_x64-setup.exe`，可以复制到其他电脑安装。手动准备环境的方法见 [Windows 构建说明](docs/windows-build.md)。

### 开发命令

```powershell
pnpm install      # 安装依赖
pnpm dev          # 启动桌面开发版
pnpm typecheck    # 类型检查
pnpm lint         # 代码检查
pnpm test         # 单元测试
```

`pnpm web:dev` 只启动前端。浏览器里没有 Tauri 原生能力，也不会运行代理内核。

<details>
<summary>更多截图</summary>
<br />

![经典风格](docs/preview_classic.jpg)

![连接](docs/preview_connections.jpg)

![设置](docs/preview_settings.jpg)

![订阅](docs/preview_profiles.jpg)

![网站出口查看](docs/preview_dialog.jpg)

</details>

## 须知

- **发布**：本地构建、手动发布。GitHub 工作流只能手动触发，日常提交不会触发云端打包。
- **兼容**：为沿用已有配置和服务，内部的可执行文件名、服务标识、数据目录与 URL 协议保留上游名称。
- **macOS**：在独立的 `clash-mac` 分支维护。本页步骤只适用于 Windows。

## 文档

- [使用说明与常见问题](docs/usage.md)
- [Windows 构建与安装](docs/windows-build.md)
- [视觉与交互规范](docs/ui-design.md)
- [Logo 与图标资源](docs/branding.md)
- [参与开发](CONTRIBUTING.md) · [更新日志](Changelog.md)

## 致谢

感谢 [Clash Verge Rev](https://github.com/clash-verge-rev/clash-verge-rev)、[Clash Verge](https://github.com/zzzgydi/clash-verge) 与 [Mihomo](https://github.com/MetaCubeX/mihomo) 的作者和贡献者。

以 [GPL-3.0-only](LICENSE) 许可发布，保留上游版权与第三方归属。
