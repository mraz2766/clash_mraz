import { Box, ButtonBase, Typography } from '@mui/material'
import { useLockFn } from 'ahooks'
import dayjs from 'dayjs'
import { useState } from 'react'
import { useNavigate } from 'react-router'

import { useDesktopText } from '@/hooks/use-desktop-text'
import { useProfiles } from '@/hooks/use-profiles'
import { useAppRefreshers, useProxiesData } from '@/providers/app-data-context'
import { updateProfile } from '@/services/cmds'
import { showNotice } from '@/services/notice-service'
import { findCurrentGroupMember } from '@/types/proxy-view'

export const SidebarQuotaCard = () => {
  const text = useDesktopText()
  const navigate = useNavigate()
  const { current, mutateProfiles } = useProfiles()
  const { proxyView } = useProxiesData()
  const { refreshAll } = useAppRefreshers()
  const [updating, setUpdating] = useState(false)

  const handleUpdate = useLockFn(async () => {
    if (!current?.uid) {
      navigate('/profile')
      return
    }
    if (current.type !== 'remote') {
      navigate('/profile')
      return
    }
    setUpdating(true)
    try {
      await updateProfile(current.uid, current.option)
      await mutateProfiles()
      await refreshAll()
    } catch (error) {
      showNotice.error(error, 3000)
    } finally {
      setUpdating(false)
    }
  })

  const extra = current?.extra
  const total = extra?.total ?? 0
  const used = (extra?.upload ?? 0) + (extra?.download ?? 0)
  const usedPct =
    total > 0 ? Math.max(2, Math.min(100, Math.round((used / total) * 100))) : 0

  let daysText = text('未导入订阅', 'No profile')
  if (current) {
    if (extra?.expire && extra.expire > 0) {
      const daysLeft = Math.ceil(
        dayjs(extra.expire * 1000).diff(dayjs(), 'day', true),
      )
      daysText =
        daysLeft > 0
          ? text(`剩余 ${daysLeft} 天`, `${daysLeft}d left`)
          : text('已到期', 'Expired')
    } else {
      daysText = text('长期有效', 'No expiry')
    }
  }

  let protoTag = current?.type === 'remote' ? 'URL' : current ? 'YAML' : 'NONE'
  if (proxyView) {
    const primaryGroup =
      proxyView.groups.find(
        (g) => !g.hidden && (g.type === 'Selector' || g.type === 'URLTest'),
      ) ?? proxyView.groups[0]
    const activeMember = primaryGroup
      ? findCurrentGroupMember(proxyView, primaryGroup)
      : undefined
    if (activeMember?.member.kind === 'node' && activeMember.member.node.type) {
      protoTag = activeMember.member.node.type.toUpperCase()
    }
  }

  return (
    <Box
      className="sidebar-quota-card"
      sx={{
        px: 1.25,
        pt: 0.75,
        pb: 0.25,
      }}
    >
      <Box
        sx={{
          p: 1.25,
          borderRadius: 'var(--radius-md)',
          border: '1px solid var(--md-outline-soft)',
          bgcolor: 'var(--md-surface-subtle)',
        }}
      >
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 1,
            mb: 1,
          }}
        >
          <Typography
            noWrap
            sx={{
              fontSize: 12,
              fontWeight: 600,
              color: 'text.primary',
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            {daysText}
          </Typography>
          <Box
            component="span"
            sx={{
              px: 0.75,
              py: 0.15,
              borderRadius: '4px',
              fontSize: 10.5,
              fontWeight: 500,
              lineHeight: 1.3,
              bgcolor: 'var(--md-surface)',
              border: '1px solid var(--md-outline)',
              color: 'text.secondary',
              flexShrink: 0,
            }}
          >
            {protoTag}
          </Box>
        </Box>

        <Box
          sx={{
            height: 4,
            width: '100%',
            borderRadius: '999px',
            overflow: 'hidden',
            bgcolor: 'var(--md-surface-container)',
            mb: 1,
          }}
        >
          <Box
            sx={{
              height: '100%',
              width: `${usedPct}%`,
              borderRadius: '999px',
              bgcolor:
                usedPct >= 90
                  ? 'var(--accent-red)'
                  : usedPct >= 75
                    ? 'var(--accent-amber)'
                    : 'var(--md-text-primary)',
              transition: 'width 400ms cubic-bezier(0.2, 0, 0, 1)',
            }}
          />
        </Box>

        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 1,
          }}
        >
          <Typography
            noWrap
            sx={{
              fontSize: 11.5,
              color: 'var(--md-text-muted)',
              minWidth: 0,
            }}
          >
            {current?.name || text('点击管理订阅', 'Manage profiles')}
          </Typography>
          <ButtonBase
            onClick={handleUpdate}
            disabled={updating}
            sx={{
              fontSize: 11.5,
              fontWeight: 500,
              color: 'text.primary',
              flexShrink: 0,
              borderRadius: '4px',
              px: 0.5,
              '&:hover': { textDecoration: 'underline' },
            }}
          >
            {updating
              ? text('更新中', 'Syncing')
              : current?.type === 'remote'
                ? text('更新', 'Sync')
                : text('管理', 'Open')}
          </ButtonBase>
        </Box>
      </Box>
    </Box>
  )
}
