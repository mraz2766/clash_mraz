import { CheckCircleOutlineRounded } from '@mui/icons-material'
import {
  alpha,
  Box,
  CircularProgress,
  ListItem,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  styled,
  type SxProps,
  type Theme,
} from '@mui/material'
import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'

import { BaseLoading } from '@/components/base'
import { useDesktopText } from '@/hooks/use-desktop-text'
import { useProxyDelayState } from '@/hooks/use-proxy-delay-state'
import { useProxySelectionStatus } from '@/hooks/use-proxy-selection-status'
import { desktopMotion } from '@/lib/motion'
import delayManager from '@/services/delay'
import {
  memberDetails,
  type ProxyGroupView,
  type ResolvedProxyMember,
} from '@/types/proxy-view'

import { proxyStatusColor } from './proxy-status-color'

interface Props {
  group: ProxyGroupView
  member: ResolvedProxyMember
  selected: boolean
  showType?: boolean
  sx?: SxProps<Theme>
  onClick?: (member: ResolvedProxyMember) => void
}

const Widget = styled(Box)(() => ({
  padding: '2px 6px',
  fontSize: 12,
  borderRadius: 'var(--radius-xs)',
  fontVariantNumeric: 'tabular-nums',
}))

// Protocol and capability tags read as muted text, not bordered badges.
const TypeBox = styled('span')(() => ({
  display: 'inline-block',
  flexShrink: 0,
  color: 'var(--md-text-muted)',
  fontSize: 11,
  marginRight: '6px',
  lineHeight: 1.5,
}))

export const ProxyItem = (props: Props) => {
  const { t } = useTranslation()
  const { group, member, selected, showType = true, sx, onClick } = props
  const text = useDesktopText()
  const pending = useProxySelectionStatus()
  const switching =
    pending?.groupName === group.name && pending.proxyName === member.ref.name
  const details = memberDetails(member)
  const unresolved = member.kind === 'unresolved'
  const name = member.ref.name
  const type = unresolved ? member.ref.reason : (details?.type ?? '')
  const now = member.kind === 'group' ? member.group.now : undefined

  // -1/<=0 为不显示，-2 为 loading
  const { delayValue, isPreset, timeout, onDelay } = useProxyDelayState(
    member,
    group.name,
  )
  const valueRef = useRef<HTMLSpanElement>(null)
  const previousDelayRef = useRef(delayValue)
  useEffect(() => {
    const previous = previousDelayRef.current
    previousDelayRef.current = delayValue
    // Do not replay entrance effects when the virtualizer mounts cached rows.
    if (
      previous === -1 ||
      previous === delayValue ||
      delayValue <= 0 ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    )
      return
    const animation = valueRef.current?.animate?.(
      [
        { opacity: 0, transform: 'translateY(2px)' },
        { opacity: 1, transform: 'none' },
      ],
      { duration: desktopMotion.standard, easing: desktopMotion.easing },
    )
    return () => animation?.cancel()
  }, [delayValue])

  return (
    <ListItem sx={sx}>
      <ListItemButton
        className="proxy-row"
        aria-busy={switching}
        aria-pressed={selected}
        dense
        disabled={unresolved}
        selected={!unresolved && selected}
        onClick={unresolved ? undefined : () => onClick?.(member)}
        sx={[
          { borderRadius: 'var(--radius-control)' },
          () => {
            const showDelay = delayValue > 0

            return {
              '&:hover .the-check': { display: !showDelay ? 'block' : 'none' },
              '&:hover .the-delay': { display: showDelay ? 'block' : 'none' },
              '&:hover .the-icon': { display: 'none' },
              '&.Mui-selected, &.Mui-selected:hover': {
                bgcolor: 'var(--md-hover)',
              },
              '&.Mui-selected .proxy-name': { fontWeight: 500 },
              backgroundColor: 'transparent',
              marginBottom: '1px',
              height: '36px',
            }
          },
        ]}
      >
        {switching && (
          <CircularProgress
            size={14}
            aria-label={text('切换中', 'Switching')}
            sx={{ mr: 1.5 }}
          />
        )}
        <ListItemText
          sx={{
            minWidth: 0,
            '& .MuiListItemText-secondary': {
              display: 'flex',
              alignItems: 'center',
              overflow: 'hidden',
              whiteSpace: 'nowrap',
            },
          }}
          title={name}
          secondary={
            <>
              <Box
                component="span"
                className="proxy-name"
                sx={{
                  display: 'inline-block',
                  minWidth: 0,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  marginRight: '10px',
                  fontSize: '13px',
                  color: 'text.primary',
                }}
              >
                {name}
                {showType && now && ` - ${now}`}
              </Box>
              {showType && <TypeBox>{type}</TypeBox>}
              {!unresolved && showType && details?.udp && (
                <TypeBox>UDP</TypeBox>
              )}
              {!unresolved && showType && details?.xudp && (
                <TypeBox>XUDP</TypeBox>
              )}
              {!unresolved && showType && details?.tfo && (
                <TypeBox>TFO</TypeBox>
              )}
              {!unresolved && showType && details?.mptcp && (
                <TypeBox>MPTCP</TypeBox>
              )}
              {!unresolved && showType && details?.smux && (
                <TypeBox>SMUX</TypeBox>
              )}
            </>
          }
        />

        <ListItemIcon
          sx={{
            justifyContent: 'flex-end',
            color: 'text.secondary',
            display: isPreset ? 'none' : '',
          }}
        >
          {!unresolved && delayValue === -2 && (
            <Widget>
              <BaseLoading />
            </Widget>
          )}

          {!unresolved && delayValue !== -2 && (
            <Widget
              className="the-check"
              onClick={(e) => {
                e.preventDefault()
                e.stopPropagation()
                void onDelay()
              }}
              sx={({ palette }) => ({
                display: 'none', // hover 时显示
                ':hover': { bgcolor: alpha(palette.primary.main, 0.15) },
              })}
            >
              {t('shared.actions.check')}
            </Widget>
          )}

          {!unresolved && delayValue > 0 && (
            // 显示延迟
            <Widget
              className="the-delay"
              onClick={(e) => {
                e.preventDefault()
                e.stopPropagation()
                void onDelay()
              }}
              sx={({ palette }) => ({
                color: proxyStatusColor(delayValue, timeout),
                ':hover': { bgcolor: alpha(palette.primary.main, 0.15) },
              })}
            >
              <span ref={valueRef} className="md-value-change">
                {delayManager.formatDelay(delayValue, timeout)}
              </span>
            </Widget>
          )}

          {!unresolved && delayValue !== -2 && delayValue <= 0 && selected && (
            // 展示已选择的 icon
            <CheckCircleOutlineRounded
              className="the-icon"
              sx={{ fontSize: 16 }}
            />
          )}
        </ListItemIcon>
      </ListItemButton>
    </ListItem>
  )
}
