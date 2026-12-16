import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

// Run against pnpm web:dev; UI_PLAYWRIGHT_ROOT may point at a bundled runtime.
const require = createRequire(process.env.UI_PLAYWRIGHT_ROOT || import.meta.url)
const { chromium } = require('playwright')
const root = fileURLToPath(new URL('../../', import.meta.url)).replaceAll(
  '\\',
  '/',
)
const output = path.join(root, 'target/ui-review')
await mkdir(output, { recursive: true })
const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.UI_BROWSER,
})
const context = await browser.newContext({
  viewport: { width: 1280, height: 900 },
  // The checks cover the Windows build; keep them identical on other hosts.
  // On macOS start the page with .claude/vite.win.config.mts.
  userAgent:
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36 Edg/140.0.0.0',
})
const page = await context.newPage()
page.setDefaultTimeout(8000)
const errors = []
page.on('pageerror', (error) => errors.push(error.stack))
await page.route('http://127.0.0.1:3000/**', async (route) => {
  if (!route.request().isNavigationRequest()) return route.continue()
  const response = await route.fetch()
  await route.fulfill({
    response,
    body: (await response.text()).replace(
      '/main.tsx',
      `/@fs/${root}tests/ui/fixture.mjs`,
    ),
  })
})
// No fixture is allowed to send data to the internet.
await page.route(/https?:\/\/(?!127\.0\.0\.1:3000\/)/, (route) => route.abort())
const navigate = async (route = '/', theme = 'light', style = 'color') => {
  await page.goto(`http://127.0.0.1:3000${route}?theme=${theme}&style=${style}`)
  await page
    .locator('.page-panel :is(.base-page, .exit-board)')
    .first()
    .waitFor()
  await page
    .locator('#initial-loading-overlay[data-hidden="true"]')
    .waitFor({ state: 'attached' })
}
const clearFocus = () => page.locator('.title-gap').click()
try {
  await navigate()
  assert.equal(await page.locator('.brand-icon').count(), 1)
  await page.waitForFunction(() => window.__uiNativeLogo === true)
  // The window has one bar: pages, settings and Windows caption buttons.
  assert.deepEqual(await page.locator('.title-tab').allInnerTexts(), [
    '出口',
    '订阅',
    '连接',
    '规则',
    '日志',
    '解锁',
  ])
  assert.equal(await page.locator('.title-tab[aria-disabled]').count(), 0)
  assert.equal(await page.locator('.caption-buttons button').count(), 3)
  // The native maximise region matches the drawn button, for snap layouts.
  const maximize = await page
    .getByRole('button', { name: '最大化', exact: true })
    .boundingBox()
  await page.waitForFunction(() => window.__uiCaption)
  const region = await page.evaluate(() => window.__uiCaption)
  assert.equal(region.x, Math.round(maximize.x))
  assert.equal(region.width, Math.round(maximize.width))
  // The exit group is chosen from its title.
  const stage = page.locator('.stage')
  const stageName = page.locator('.stage-name')
  await page.waitForFunction(
    () => document.querySelector('.stage-name')?.textContent === '日本 3',
  )
  assert.match(await stage.innerText(), /52\s*毫秒/)
  await page.locator('.title-menu').click()
  await page.getByRole('menuitem', { name: 'AI 服务', exact: true }).waitFor()
  await page.screenshot({ path: path.join(output, 'home-group-menu.png') })
  await page.keyboard.press('Escape')
  await page.getByRole('menu').waitFor({ state: 'hidden' })
  await page.keyboard.press('Control+,')
  await page.getByRole('tab', { name: '通用', exact: true }).waitFor()
  await page.getByText('首页显示内容', { exact: true }).click()
  const contentDialog = page.getByRole('dialog')
  await contentDialog.waitFor()
  assert.ok((await contentDialog.boundingBox()).width <= 401)
  await contentDialog.getByRole('checkbox').first().uncheck()
  await contentDialog.getByRole('button', { name: '取消', exact: true }).click()
  await page.getByText('首页显示内容', { exact: true }).click()
  assert.equal(
    await contentDialog.getByRole('checkbox').first().isChecked(),
    true,
  )
  await contentDialog.getByRole('checkbox').first().uncheck()
  await page.screenshot({ path: path.join(output, 'home-content-dialog.png') })
  await contentDialog.getByRole('button', { name: '保存', exact: true }).click()
  await contentDialog.waitFor({ state: 'hidden' })
  assert.equal(
    await page.evaluate(() => window.__uiFixture.verge.home_cards.network),
    false,
  )
  await navigate()
  assert.equal(await page.locator('#home-diagnostics-panel').count(), 0)
  assert.equal(
    await page.evaluate(() => window.__uiCalls.includes('get_system_info')),
    false,
  )
  const more = page.getByRole('button', { name: '更多操作', exact: true })
  const openRouteCheck = async () => {
    await more.click()
    await page.getByRole('menuitem', { name: '查网站走哪个出口' }).click()
  }
  await openRouteCheck()
  await page.getByRole('textbox', { name: '网站域名' }).fill('missing.example')
  await page.getByRole('button', { name: '查看', exact: true }).click()
  assert.match(await page.getByRole('dialog').innerText(), /没有记录不代表直连/)
  await page.getByRole('button', { name: '关闭', exact: true }).click()
  await page.getByRole('dialog').waitFor({ state: 'hidden' })
  await page.keyboard.press('Control+,')
  const search = page.getByRole('textbox', {
    name: '搜索所有设置',
    exact: true,
  })
  await search.fill('UWP')
  assert.match(await page.locator('.settings-results').innerText(), /UWP 工具/)
  await page.keyboard.press('Control+1')
  assert.match(page.url(), /settings/)
  await search.fill('')
  await page.getByRole('tab', { name: '外观', exact: true }).click()
  // Interface style: the choice is saved and repaints the whole shell.
  const styles = page.getByRole('group', { name: '界面风格', exact: true })
  const pageAccent = () =>
    page.evaluate(() =>
      getComputedStyle(document.documentElement)
        .getPropertyValue('--accent')
        .trim(),
    )
  await styles.getByRole('button', { name: '经典', exact: true }).click()
  await page.waitForFunction(
    () =>
      window.__uiFixture.verge.theme_style === 'classic' &&
      document.documentElement.dataset.style === 'classic',
  )
  // Classic is ink only; Colour takes the hue of the exit's region.
  const hue = () =>
    page.evaluate(() =>
      getComputedStyle(document.documentElement)
        .getPropertyValue('--exit-hue')
        .trim(),
    )
  assert.notEqual(await pageAccent(), await hue())
  await navigate('/settings')
  assert.equal(await pageAccent(), await hue())
  await page.getByRole('tab', { name: '外观', exact: true }).click()
  const logoSwitch = page.getByRole('switch', {
    name: '显示 Logo',
    exact: true,
  })
  assert.equal(await logoSwitch.isChecked(), true)
  await logoSwitch.uncheck()
  assert.equal(await page.locator('.brand-icon').count(), 0)
  await page.waitForFunction(() => window.__uiNativeLogo === false)
  await page.reload()
  await logoSwitch.waitFor()
  assert.equal(await logoSwitch.isChecked(), false)
  assert.equal(await page.locator('.brand-icon').count(), 0)
  await page.waitForFunction(() => window.__uiNativeLogo === false)
  await logoSwitch.check()
  await page.locator('.brand-icon').waitFor()
  assert.equal(await page.locator('.brand-icon').count(), 1)
  await page.waitForFunction(() => window.__uiNativeLogo === true)
  await clearFocus()
  // Away from the exit page the stage folds into the bar and leads back.
  assert.equal((await stage.boundingBox()).height, 40)
  await page.locator('.stage-chip').click()
  await page.locator('.exit-board').waitFor()
  await page.waitForFunction(
    () => document.querySelector('.stage').offsetHeight === innerHeight,
  )
  // Check mode controls and native-independent keyboard behavior.
  // Scoped to the mode group: the "规则" nav item has the same name.
  const modeGroup = page.getByRole('group', { name: '代理模式卡', exact: true })
  await modeGroup.getByRole('button', { name: '全局', exact: true }).click()
  await page.waitForFunction(() => window.__uiFixture.config.mode === 'global')
  await modeGroup.getByRole('button', { name: '规则', exact: true }).click()
  await page.waitForFunction(() => window.__uiFixture.config.mode === 'rule')
  // With both switches off nothing is taken over and the colour goes away.
  const systemProxy = page.getByRole('switch', { name: '系统代理' })
  await systemProxy.uncheck()
  await page.waitForFunction(
    () => document.querySelector('.stage-name')?.textContent === '未接管',
  )
  assert.equal(await hue(), '')
  await systemProxy.check()
  await page.waitForFunction(
    () => document.querySelector('.stage-name')?.textContent === '日本 3',
  )
  await page.locator('.diagnostics-toggle').click()
  await page.waitForFunction(() => window.__uiCalls.includes('get_system_info'))
  await page.locator('.diagnostics-toggle').click()
  // The panel collapses with a short height animation before unmounting.
  await page.locator('#home-diagnostics-panel').waitFor({ state: 'detached' })
  // Old versions persisted the editor even if the user never connected a chain.
  await page.evaluate(() =>
    localStorage.setItem('proxy-chain-mode-enabled', 'true'),
  )
  await navigate('/proxies')
  // The old node page leads to the exit page, outside the chain editor.
  assert.equal(new URL(page.url()).pathname, '/')
  const openChain = async () => {
    await more.click()
    await page.getByRole('menuitem', { name: '链式代理' }).click()
    await page.getByText('代理链配置', { exact: true }).waitFor()
  }
  assert.equal(await page.locator('.chain-editor').count(), 0)
  await openChain()
  await page.getByRole('option', { name: /^首尔1，/ }).click()
  await page.getByText('入口', { exact: true }).waitFor()
  assert.equal(
    await page.evaluate(() => window.__uiFixture.groups[0].now),
    '日　本3',
  )
  await page.getByRole('button', { name: '退出链式代理' }).click()
  await page.locator('.chain-editor').waitFor({ state: 'detached' })
  assert.equal(
    await page.evaluate(() =>
      window.__uiCalls.includes('update_proxy_chain_config_in_runtime'),
    ),
    false,
  )
  await openChain()
  await navigate()
  assert.equal(await page.locator('.chain-editor').count(), 0)
  // A row of another group puts that group on the board and the stage.
  const otherGroup = (name) =>
    page.locator('button.board-row').filter({ hasText: name })
  await otherGroup('AI 服务').click()
  await page.getByRole('group', { name: 'AI 服务', exact: true }).waitFor()
  assert.match(await stage.innerText(), /“AI 服务”的流量从这里出去/)
  await otherGroup('节点选择').click()
  await page.getByRole('group', { name: '节点选择', exact: true }).waitFor()
  // The TCP nodes still work in this mixed group.
  await page.evaluate(() => {
    window.__uiTimeoutUdp = true
  })
  await page.getByRole('button', { name: '全部测速', exact: true }).click()
  await page.getByText(/12 个 UDP 节点.*重启光猫/).waitFor()
  await page.evaluate(() => {
    window.__uiTimeoutUdp = false
  })
  await page
    .getByRole('button', { name: '全部测速', exact: true })
    .click({ timeout: 20000 })
  await page
    .getByRole('button', { name: '全部测速', exact: true })
    .waitFor({ timeout: 20000 })
  // Right-click opens a node without switching to it.
  const cell = (name) =>
    page.getByRole('option', { name: new RegExp(`^${name}，`) })
  await cell('日本1').click({ button: 'right' })
  const card = page.getByRole('dialog', { name: '节点详情' })
  await card.getByText('日本1', { exact: true }).waitFor()
  assert.equal(
    await page.evaluate(() => window.__uiFixture.groups[0].now),
    '日　本3',
  )
  await page.keyboard.press('Escape')
  await card.waitFor({ state: 'hidden' })
  // A switch is outlined while the core works on it, then takes the colour.
  const japanHue = await hue()
  await cell('首尔1').click()
  await page.locator('.cell[aria-busy="true"]').waitFor()
  await page.waitForFunction(() => window.__uiFixture.groups[0].now === '首尔1')
  await page.waitForFunction(
    () => document.querySelector('.stage-name')?.textContent === '首尔 1',
  )
  assert.equal(await cell('首尔1').getAttribute('aria-selected'), 'true')
  assert.notEqual(await hue(), japanHue)
  // Arrow keys walk the nodes, Enter switches.
  await cell('首尔1').focus()
  await page.keyboard.press('ArrowRight')
  assert.match(
    await page.evaluate(() => document.activeElement.ariaLabel),
    /^首尔2，/,
  )
  await page.keyboard.press('ArrowDown')
  assert.match(
    await page.evaluate(() => document.activeElement.ariaLabel),
    /^新加坡/,
  )
  await page.evaluate(() => {
    window.__uiFailSelection = true
  })
  await cell('香港1').click()
  await page.getByText('演示：节点切换失败', { exact: false }).waitFor()
  assert.equal(await cell('首尔1').getAttribute('aria-selected'), 'true')
  assert.equal(await stageName.innerText(), '首尔 1')
  // Filtering keeps only matching nodes.
  await page.getByRole('button', { name: '筛选', exact: true }).click()
  await page.getByPlaceholder('节点名或协议').fill('洛杉矶')
  await page.waitForFunction(
    () => document.querySelectorAll('.cell').length === 1,
  )
  await page.getByRole('button', { name: '取消筛选', exact: true }).click()
  await page.waitForFunction(
    () => document.querySelectorAll('.cell').length > 20,
  )
  // Command palette: search a node across groups and switch to it.
  await page.evaluate(() => {
    window.__uiFailSelection = false
  })
  await clearFocus()
  await page.keyboard.press('Control+k')
  await page
    .getByRole('combobox', { name: '搜索命令', exact: true })
    .fill('美国1')
  await page.keyboard.press('Enter')
  await page.waitForFunction(() => window.__uiFixture.groups[0].now === '美国1')
  // Closing every connection asks first; cancelling leaves them alone.
  await navigate('/connections')
  await page.getByRole('button', { name: '关闭全部', exact: true }).click()
  await page.getByRole('dialog').getByText('关闭全部连接？').waitFor()
  await page.getByRole('button', { name: '取消', exact: true }).click()
  await page.getByRole('dialog').waitFor({ state: 'hidden' })
  assert.equal(
    await page.evaluate(() =>
      window.__uiCalls.includes('plugin:mihomo|close_all_connections'),
    ),
    false,
  )
  // Profiles: frequent action labelled, the rest in a labelled menu.
  await navigate('/profile')
  await page
    .getByRole('button', { name: '更新所有订阅', exact: true })
    .waitFor()
  await page.getByRole('button', { name: '更多操作', exact: true }).click()
  await page.getByRole('menuitem', { name: '批量操作', exact: true }).waitFor()
  await page.keyboard.press('Escape')
  await page.getByRole('menu').waitFor({ state: 'hidden' })
  // Unlock page lists the demo services and runs a full check.
  await navigate('/unlock')
  await page.getByText('Netflix', { exact: true }).waitFor()
  await page.getByRole('button', { name: '测试全部', exact: true }).click()
  await page.waitForFunction(() =>
    window.__uiCalls.includes('check_media_unlock'),
  )
  await page.evaluate(() =>
    localStorage.setItem('clash.ui.traffic-color-mode', 'soft'),
  )
  // Render each route at desktop and compact sizes, in every style and theme.
  for (const [style, theme] of [
    ['color', 'light'],
    ['color', 'dark'],
    ['classic', 'light'],
    ['classic', 'dark'],
  ]) {
    for (const width of [1280, 800]) {
      await page.setViewportSize({ width, height: width === 800 ? 600 : 900 })
      for (const route of [
        '/',
        '/profile',
        '/connections',
        '/rules',
        '/logs',
        '/unlock',
        '/settings',
      ]) {
        await navigate(route, theme, style)
        if (route === '/profile' && width === 1280) {
          const card = page
            .locator('[aria-selected="true"]')
            .filter({ hasText: '日常订阅' })
          await card.waitFor()
          const bounds = await card.boundingBox()
          assert.ok(bounds.width < 460 && bounds.height < 150)
          if (style === 'color' && theme === 'light')
            await page.screenshot({
              animations: 'disabled',
              path: path.join(root, 'docs/preview_profiles.jpg'),
              quality: 90,
            })
        }
        if (route === '/connections')
          await page
            .getByText('example.com:443', { exact: true })
            .first()
            .waitFor()
        if (route === '/logs')
          await page.locator('.type[data-type="info"]').first().waitFor()
        if (route === '/')
          await page.waitForFunction(() =>
            document.querySelector('.stage-quota')?.textContent.includes('40'),
          )
        await page.screenshot({
          animations: 'disabled',
          path: path.join(
            output,
            `${route === '/' ? 'home' : route.slice(1)}-${style}-${theme}-${width}.png`,
          ),
        })
        assert.equal(
          await page.evaluate(
            () => document.documentElement.scrollWidth > innerWidth,
          ),
          false,
          `overflow: ${route}, ${style}, ${theme}, ${width}`,
        )
      }
    }
  }
  // High DPI and reduced motion use the same real components and isolated IPC.
  const cdp = await context.newCDPSession(page)
  await cdp.send('Emulation.setDeviceMetricsOverride', {
    width: 800,
    height: 600,
    deviceScaleFactor: 2,
    mobile: false,
  })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await navigate('/', 'dark')
  await page.screenshot({
    animations: 'disabled',
    path: path.join(output, 'home-dark-hidpi.png'),
  })
  assert.equal(
    await page.evaluate(
      () => document.documentElement.scrollWidth > innerWidth,
    ),
    false,
  )
  await cdp.send('Emulation.clearDeviceMetricsOverride')
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  // README screenshots show actual UI with fixture data, without development diagnostics.
  for (const theme of ['light', 'dark']) {
    await navigate('/', theme)
    await page.waitForFunction(() =>
      document.querySelector('.stage-quota')?.textContent.includes('40'),
    )
    await page.getByRole('button', { name: '全部测速' }).waitFor()
    await page.addStyleTag({
      content: '[data-development-only] { display:none !important; }',
    })
    await page.screenshot({
      animations: 'disabled',
      path: path.join(root, `docs/preview_${theme}.jpg`),
      quality: 90,
    })
  }
  await navigate('/', 'light', 'classic')
  await page.waitForFunction(() =>
    document.querySelector('.stage-quota')?.textContent.includes('40'),
  )
  await page.screenshot({
    animations: 'disabled',
    path: path.join(root, 'docs/preview_classic.jpg'),
    quality: 90,
  })
  await navigate('/settings')
  await page.getByRole('tab', { name: '外观', exact: true }).click()
  await page.getByRole('group', { name: '界面风格', exact: true }).waitFor()
  await page.screenshot({
    animations: 'disabled',
    path: path.join(root, 'docs/preview_settings.jpg'),
    quality: 90,
  })
  await navigate('/connections')
  await page.getByText('example.com:443', { exact: true }).first().waitFor()
  await page.screenshot({
    animations: 'disabled',
    path: path.join(root, 'docs/preview_connections.jpg'),
    quality: 90,
  })
  await navigate()
  await openRouteCheck()
  await page.getByRole('textbox', { name: '网站域名' }).fill('example.com')
  await page.getByRole('button', { name: '查看', exact: true }).click()
  await page.getByRole('dialog').getByText(/日本3/).waitFor()
  await page.keyboard.press('Control+2')
  assert.doesNotMatch(page.url(), /profile/)
  await page.addStyleTag({
    content: '[data-development-only] { display:none !important; }',
  })
  await page.screenshot({
    animations: 'disabled',
    path: path.join(root, 'docs/preview_dialog.jpg'),
    quality: 90,
  })
  assert.deepEqual(errors, [])
  console.log(
    'UI checks passed; 56 route/style/theme/size screenshots:',
    output,
  )
} catch (error) {
  await page.screenshot({ path: path.join(output, 'failure.png') })
  console.error('Browser errors:', errors)
  console.error(
    'Page:',
    (await page.locator('body').innerText()).slice(0, 2500),
  )
  throw error
} finally {
  await browser.close()
}
