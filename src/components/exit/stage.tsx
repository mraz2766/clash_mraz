import { AnimatePresence, m } from 'motion/react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useLocation, useNavigate } from 'react-router'

import {
  DEFAULT_HOME_CARDS,
  type HomeCardsSettings,
} from '@/components/home/home-card-settings'
import { BrandMark } from '@/components/layout/brand-mark'
import { LightweightTrafficErrorBoundary } from '@/components/shared/traffic-error-boundary'
import { useDesktopText } from '@/hooks/use-desktop-text'
import { useLogoPreference } from '@/hooks/use-logo-preference'
import { useNodeTitle } from '@/hooks/use-node-title'
import { useProfiles } from '@/hooks/use-profiles'
import { useTrafficData } from '@/hooks/use-traffic-data'
import { useUpdateProfile } from '@/hooks/use-update-profile'
import { useVerge } from '@/hooks/use-verge'
import { useVisibility } from '@/hooks/use-visibility'
import { resolveThemeStyle } from '@/pages/_theme'
import { usePrivacyProbeStore } from '@/services/privacy-probe-store'
import { memberDetails } from '@/types/proxy-view'
import { classifyDelay } from '@/utils/delay'
import { stripLeadingEmoji } from '@/utils/display'
import { placeNode } from '@/utils/node-region'
import parseTraffic from '@/utils/parse-traffic'
import { describeSubscription } from '@/utils/subscription'

import { useExit } from './exit-context'
import { PrivacyWarning } from './privacy-warning'

/** Width in half characters: one CJK character counts as two. */
const textWidth = (value: string) =>
  [...value].reduce((sum, c) => sum + (/[⺀-￯]/.test(c) ? 2 : 1), 0)
const nameSize = (name: string) => {
  const width = textWidth(name)
  return width <= 9 ? 'l' : width <= 13 ? 'm' : width <= 20 ? 's' : 'xs'
}

// The colour of the exit. A change wipes the new one across the old.
const Paint = ({ color }: { color: string | null }) => {
  const [layers, setLayers] = useState([{ id: 0, color }])
  const top = layers[layers.length - 1]
  if (top.color !== color)
    setLayers([...layers.slice(-2), { id: top.id + 1, color }])
  return (
    <div className="stage-paint" aria-hidden="true">
      {layers.map((layer) => (
        <i
          key={layer.id}
          data-first={layer.id === 0 || undefined}
          style={{ background: layer.color ?? 'var(--canvas)' }}
          onAnimationEnd={() =>
            setLayers((all) => all.filter(({ id }) => id >= layer.id))
          }
        />
      ))}
    </div>
  )
}

const Rates = () => {
  const text = useDesktopText()
  const visible = useVisibility()
  const {
    response: { data },
  } = useTrafficData({ enabled: visible })
  const rate = (label: string, now = 0, total = 0) => {
    const [value, unit] = parseTraffic(now)
    return (
      <div>
        <b>
          {value}
          <small>{unit}/s</small>
        </b>
        <span>
          {label} {parseTraffic(total).join(' ')}
        </span>
      </div>
    )
  }
  return (
    <div className="stage-flow">
      {rate(text('下载，共', 'Down, total'), data?.down, data?.downTotal)}
      {rate(text('上传，共', 'Up, total'), data?.up, data?.upTotal)}
    </div>
  )
}

const CompactRate = () => {
  const visible = useVisibility()
  const {
    response: { data },
  } = useTrafficData({ enabled: visible })
  return <span>↓ {parseTraffic(data?.down ?? 0).join(' ')}/s</span>
}

const Quota = () => {
  const text = useDesktopText()
  const navigate = useNavigate()
  const { current } = useProfiles()
  const { updating, update } = useUpdateProfile()
  if (!current) return null
  const { total, used, ratio, daysLeft, expired } =
    describeSubscription(current)
  const amount = (bytes: number) => parseTraffic(bytes).join(' ')
  return (
    <div className="stage-quota">
      <div>
        <button type="button" onClick={() => navigate('/profile')}>
          {total > 0
            ? text(
                `订阅已用 ${amount(used)} / ${amount(total)}`,
                `${amount(used)} of ${amount(total)} used`,
              )
            : current.name}
        </button>
        <span>
          {daysLeft !== null &&
            (expired
              ? text('已到期', 'Expired')
              : text(`剩 ${daysLeft} 天`, `${daysLeft} days left`))}
        </span>
        {current.type === 'remote' && (
          <button
            type="button"
            disabled={updating}
            onClick={() => void update(current)}
          >
            {updating ? text('更新中', 'Updating') : text('更新', 'Update')}
          </button>
        )}
      </div>
      {total > 0 && (
        <i>
          <i style={{ width: `${ratio * 100}%` }} />
        </i>
      )}
    </div>
  )
}

// Exit address, for reading and for copying.
const Address = () => {
  const text = useDesktopText()
  const { dnsProbe, runDnsAndExitIpProbe } = usePrivacyProbeStore()
  const [copied, setCopied] = useState(false)
  const ip = dnsProbe.result?.ip
  if (dnsProbe.pending) return <>{text('正在获取', 'Looking up')}</>
  if (!ip)
    return (
      <button type="button" onClick={() => void runDnsAndExitIpProbe()}>
        {text('没有获取到，重试', 'Unknown, try again')}
      </button>
    )
  return (
    <button
      type="button"
      title={text('点击复制', 'Click to copy')}
      onClick={() =>
        void navigator.clipboard?.writeText(ip).then(() => {
          setCopied(true)
          window.setTimeout(() => setCopied(false), 1400)
        })
      }
    >
      {copied ? text('已复制', 'Copied') : ip}
    </button>
  )
}

/**
 * Where traffic leaves from. On the exit page it fills the left of the window;
 * on the others it folds into the title bar, so the exit stays in sight.
 */
export const Stage = () => {
  const text = useDesktopText()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const folded = useLocation().pathname !== '/'
  const { showLogo } = useLogoPreference()
  const { verge } = useVerge()
  const { dnsProbe } = usePrivacyProbeStore()
  const exit = useExit()
  const { takenOver, isDirect, isMain, group, member, leaf, timeout } = exit
  const cards =
    (verge?.home_cards as HomeCardsSettings | undefined) ?? DEFAULT_HOME_CARDS

  const title = useNodeTitle()
  const nodeName = leaf ? title(leaf.ref.name) : ''
  const idle = !takenOver
  const name = idle
    ? text('未接管', 'Off')
    : isDirect
      ? text('直连', 'Direct')
      : exit.isPending
        ? ''
        : nodeName || t('home.components.currentProxy.labels.noActiveNode')
  const groupLabel = group ? stripLeadingEmoji(group.name) : ''
  const lead = idle
    ? text('流量直接从这台电脑出去', 'Traffic leaves straight from this PC')
    : isDirect
      ? text('所有流量都不经过节点', 'Nothing goes through a node')
      : isMain
        ? text('你的流量从这里出去', 'Your traffic leaves here')
        : text(
            `“${groupLabel}”的流量从这里出去`,
            `“${groupLabel}” traffic leaves here`,
          )

  const state = classifyDelay(exit.delay, timeout)
  const hue = leaf && !isDirect ? placeNode(leaf.ref.name).region?.hue : null
  const color = idle
    ? null
    : resolveThemeStyle(verge?.theme_style) === 'color' && hue
      ? hue
      : 'var(--stage-neutral)'

  const details = leaf ? memberDetails(leaf) : undefined
  const facts: [string, React.ReactNode][] = []
  if (isMain || isDirect)
    facts.push([text('地址', 'Address'), <Address key="ip" />])
  if (!isDirect && details) facts.push([text('协议', 'Type'), details.type])
  if (!isDirect && member && leaf !== member)
    facts.push([text('经由', 'Via'), stripLeadingEmoji(member.ref.name)])
  if ((isMain || isDirect) && dnsProbe.result?.isp)
    facts.push([text('网络', 'Network'), dnsProbe.result.isp])

  const latency =
    state === 'measured'
      ? text('毫秒', 'ms')
      : state === 'testing'
        ? text('正在测速', 'Testing')
        : state === 'untested'
          ? text('还没有测速', 'Not tested yet')
          : text('节点没有响应', 'No response')

  return (
    <section
      className="stage"
      data-folded={folded || undefined}
      data-idle={idle || undefined}
      aria-label={text('当前出口', 'Current exit')}
    >
      <Paint color={color} />
      <div className="stage-top" data-tauri-drag-region="true">
        {showLogo && <BrandMark />}
        {folded && (
          <button
            type="button"
            className="stage-chip"
            title={text('打开出口页', 'Open the exit page')}
            onClick={() => navigate('/')}
          >
            <b>{name}</b>
            {!idle && !isDirect && state === 'measured' && (
              <span>
                {exit.delay} {latency}
              </span>
            )}
            {!idle && cards.traffic && <CompactRate />}
          </button>
        )}
      </div>
      <div className="stage-body" inert={folded} aria-live="polite">
        <div className="stage-where">
          <p>{lead}</p>
          <h1 className="stage-name" data-size={nameSize(name)} title={name}>
            <AnimatePresence mode="wait" initial={false}>
              <m.span
                key={name}
                initial={{ y: '100%' }}
                animate={{ y: 0 }}
                exit={{
                  y: '-100%',
                  transition: { duration: 0.12, ease: 'easeIn' },
                }}
                transition={{ duration: 0.26, ease: [0.2, 0.8, 0.2, 1] }}
              >
                {name || ' '}
              </m.span>
            </AnimatePresence>
          </h1>
          {idle ? (
            <p className="stage-hint">
              {nodeName &&
                text(
                  `${nodeName} 已选好，打开右侧任一开关即可使用`,
                  `${nodeName} is ready. Turn on either switch to use it.`,
                )}
            </p>
          ) : (
            <>
              {!isDirect && (
                <div className="stage-latency">
                  {state === 'measured' && `${exit.delay} `}
                  <small>{latency}</small>
                </div>
              )}
              <dl className="stage-facts">
                {facts.map(([label, value]) => (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>
              {!folded && !isDirect && <PrivacyWarning />}
            </>
          )}
        </div>
        <div className="stage-meter">
          {!idle && cards.traffic && !folded && (
            <LightweightTrafficErrorBoundary>
              <Rates />
            </LightweightTrafficErrorBoundary>
          )}
          {cards.profile && <Quota />}
        </div>
      </div>
    </section>
  )
}
