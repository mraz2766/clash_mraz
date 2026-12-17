<p align="center">
  <img src="src/assets/image/logo.png" width="96" alt="Clash" />
</p>

<h1 align="center">Clash</h1>

<p align="center">Windows x64 桌面代理客户端 · 选择节点、查看流量出口、排查连接异常</p>

<p align="center">
  <a href="https://github.com/mraz2766/clash_mraz/releases">下载</a> ·
  <a href="#安装">安装</a> ·
  <a href="#第一次使用">第一次使用</a> ·
  <a href="#规则与-dns-预设">可选预设</a> ·
  <a href="#隐私检测">隐私检测</a> ·
  <a href="#从源码构建">从源码构建</a> ·
  <a href="docs/usage.md">使用说明</a>
</p>

<br />

| 浅色 | 深色 |
| --- | --- |
| ![浅色首页](docs/preview_light.jpg) | ![深色首页](docs/preview_dark.jpg) |

基于 [Clash Verge Rev](https://github.com/clash-verge-rev/clash-verge-rev) 和 [Mihomo](https://github.com/MetaCubeX/mihomo) 开发。**请自备订阅链接或本地 YAML 配置。**

- **选择出口**　按地区浏览节点，比较延迟，切换代理组。
- **核对连接**　查看当前出口 IP，查询网站实际使用的节点。
- **排查异常**　出口页按需提示 DNS 配置问题和 WebRTC 地址差异。详细结果在页面底部的 **诊断信息** 中。
- **切换外观**　在 **设置 → 外观 → 界面风格** 选择跟随出口地区换色的彩色风格，或黑白灰的经典风格。

## 系统要求

- Windows 10 / 11，64 位（x64）。
- WebView2 运行时：Windows 11 自带；Windows 10 若未安装，安装程序会自动下载。
- 使用虚拟网卡（TUN）模式时，需要管理员权限安装一次后台服务。

## 安装

1. 打开 [Releases](https://github.com/mraz2766/clash_mraz/releases)，下载 `Clash_<版本>_x64-setup.exe`。
2. 双击运行，按向导完成安装。
3. 升级前先右键托盘图标退出 Clash，再运行新版安装包覆盖安装，订阅与设置会保留，不需要先卸载。

卸载请使用 Windows **设置 → 应用 → 已安装的应用**。

> 应用内自动更新仍指向上游项目，会把界面换回原版。请从本仓库手动下载新版本覆盖安装。

## 第一次使用

使用自己的订阅规则时，完成以下四步即可。需要本仓库的分流规则时，再应用[可选预设](#规则与-dns-预设)。

**1. 导入订阅。** 打开上方的 **订阅**，把订阅链接粘贴到输入框，点击 **导入**。导入后点击订阅卡片，把它设为当前使用；卡片上会显示 **正在使用**。本地 YAML 配置可以点 **新建** 添加。

**2. 选择节点。** 回到 **出口** 页，左侧色块里的大字就是当前出口节点。

- 右侧按地区列出全部节点，最快的在前，点一下就能切换；右键可以查看详情。
- 点 **全部测速** 重新测一遍延迟，超时的节点显示为红色。
- 点标题 **节点选择 ⌄**，可以改看其他代理组。

**3. 开启代理。** 出口页右上角有两个开关：

| 开关 | 作用 | 适合 |
| --- | --- | --- |
| **系统代理** | 设置 Windows 系统代理，浏览器等遵循系统设置的程序会走代理 | 日常浏览，开箱即用 |
| **虚拟网卡模式**（TUN） | 通过虚拟网卡接管符合路由设置的流量，支持不读取系统代理的程序 | 命令行工具、游戏、UWP 应用 |

第一次开启虚拟网卡模式时，下方会显示黄色的 **需要安装服务**。打开开关后按提示安装服务，会弹出一次管理员授权。安装后可以正常开关，以后不需要再次授权。点开关左侧的文字可以打开详细设置。

**4. 选择模式。** 出口页上方的 **规则 / 全局 / 直连** 决定流量怎么走：

- **规则**：按订阅里的规则分流（推荐）。
- **全局**：所有流量走选中的节点。
- **直连**：全部直连，相当于临时关闭代理。

关闭窗口后 Clash 会留在任务栏托盘继续运行，右键托盘图标可以快速开关代理或退出。

## 规则与 DNS 预设

如果想使用本仓库的分流规则，先导入并启用订阅，安装后台服务。在仓库根目录打开 PowerShell，运行以下命令。安装包用户可从仓库首页选择 **Code → Download ZIP**，解压后进入该目录。

```powershell
powershell -ExecutionPolicy Bypass -File scripts\apply-config.ps1
```

脚本会备份已有配置和扩展文件，应用预设并重启 Clash。加上 `-NoRestart` 可跳过重启。备份位于 `%APPDATA%\io.github.clash-verge-rev.clash-verge-rev\preset-backup-*`。重启后确认已开启 **虚拟网卡模式**、关闭 **系统代理**，然后在 **规则** 模式下从 **🚀 节点选择** 中选择出口。

| 文件 | 作用 |
| --- | --- |
| [Script.js](presets/Script.js) | 设置分流规则和代理组，国内常用站点直连，AI、开发与海外服务使用所选节点 |
| [dns_config.yaml](presets/dns_config.yaml) | 使用 Fake-IP。默认通过所选节点请求 Cloudflare、Google DoH，直连域名和代理服务器域名另用直连解析器，私有域名使用系统解析 |
| [Merge.yaml](presets/Merge.yaml) | 配置 TCP 并发、进程匹配、GeoData 更新与流量嗅探 |
| [config.yaml](presets/config.yaml) | 配置规则模式、IPv6、TUN、浏览器 WebRTC 策略和 TUIC 解析选项 |

## 隐私检测

内核就绪后，应用会检测当前出口。切换节点、代理模式或 DNS 配置后会重新检测。**出口信息下方只在发现异常时显示提示**，点击提示可查看原因和处理选项。

| 提示 | 建议操作 |
| --- | --- |
| DNS 配置需检查 | 在虚拟网卡设置中检查严格路由和 DNS 劫持是否均已启用。配置提示本身不能证明发生了泄露。 |
| WebRTC 地址与出口不同 | 比对两个公网地址，确认 UDP 与网页流量是否按预期分流。可开启虚拟网卡后重新检测。 |

在 **出口 → 诊断信息** 中点击 **DNS** 或 **WebRTC** 可单独复测。鼠标悬停在 DNS 行可查看本次观察到的解析器地址。探测超时、未取得地址或 IPv4 与 IPv6 无法直接比较时，结果可能无法确认。没有提示也不代表所有应用都通过了检测。

检测会请求 IPLeak 获取出口和解析器信息，出口查询失败时使用 ip.sb 作为备用源。WebRTC 通过 Google STUN 检测应用内网络环境，结果仅代表当前应用，浏览器需分别验证。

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

**升级时提示无法写入 `verge-mihomo.exe`？** 先从托盘退出 Clash，等内核停止后点击 **重试**。如果文件仍被占用，重启 Windows 后再安装。不同版本可能附带不同内核，直接忽略可能保留旧版。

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
