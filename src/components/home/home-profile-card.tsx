import { Box, ButtonBase, Typography } from '@mui/material'
import { useLockFn } from 'ahooks'
import dayjs from 'dayjs'
import { useState } from 'react'
import { useNavigate } from 'react-router'

import { useDesktopText } from '@/hooks/use-desktop-text'
import { useAppRefreshers } from '@/providers/app-data-context'
import { updateProfile } from '@/services/cmds'
import { showNotice } from '@/services/notice-service'
import parseTraffic from '@/utils/parse-traffic'

interface ProfileExtra {
  upload: number
  download: number
  total: number
  expire: number
}

interface ProfileItem {
  uid: string
  type?: 'local' | 'remote' | 'merge' | 'script'
  name?: string
  extra?: ProfileExtra
  option?: any
}

interface HomeProfileCardProps {
  current: ProfileItem | null | undefined
  onProfileUpdated?: () => void
}

const linkSx = {
  px: 0.75,
  py: 0.35,
  fontSize: 12,
  whiteSpace: 'nowrap',
  color: 'var(--md-text-muted)',
  borderRadius: 'var(--radius-xs)',
  '&:hover': { color: 'text.primary', bgcolor: 'var(--md-hover)' },
} as const

// Subscription as one quiet row: name, usage track, remainder and actions.
export const HomeProfileCard = ({
  current,
  onProfileUpdated,
}: HomeProfileCardProps) => {
  const text = useDesktopText()
  const navigate = useNavigate()
  const { refreshAll } = useAppRefreshers()
  const [updating, setUpdating] = useState(false)

  const onUpdateProfile = useLockFn(async () => {
    if (!current?.uid) return
    setUpdating(true)
    try {
      await updateProfile(current.uid, current.option)
      onProfileUpdated?.()
      refreshAll()
    } catch (err) {
      showNotice.error(err, 3000)
    } finally {
      setUpdating(false)
    }
  })

  const extra = current?.extra
  const total = extra?.total ?? 0
  const used = (extra?.upload ?? 0) + (extra?.download ?? 0)
  const usedRatio = total > 0 ? Math.min(1, used / total) : 0
  const meterColor =
    usedRatio >= 0.9
      ? 'var(--accent-red)'
      : usedRatio >= 0.75
        ? 'var(--accent-amber)'
        : 'var(--accent-blue)'

  const usageText =
    total > 0
      ? `${text('已用', 'Used')} ${parseTraffic(used).join(' ')} / ${parseTraffic(total).join(' ')}`
      : current
        ? text('不限流量', 'Unlimited')
        : text('还没有导入订阅', 'No profile imported')
  const expiryText =
    extra && extra.expire > 0
      ? `${dayjs(extra.expire * 1000).format('YYYY-MM-DD')} ${text('到期', 'expires')}`
      : null

  return (
    <Box
      className="home-subscription surface-card"
      sx={{
        pl: 2,
        pr: 1.25,
        minHeight: 48,
        display: 'flex',
        alignItems: 'center',
        gap: 2,
        fontSize: 12,
        color: 'var(--md-text-muted)',
        fontVariantNumeric: 'tabular-nums',
      }}
    >
      <Typography
        noWrap
        sx={{
          minWidth: 0,
          maxWidth: '30%',
          fontSize: 12,
          fontWeight: 600,
          color: 'text.primary',
        }}
      >
        {current?.name || text('当前订阅', 'Current profile')}
      </Typography>
      {total > 0 && (
        <Box
          role="meter"
          aria-label={usageText}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(usedRatio * 100)}
          sx={{
            flex: '1 1 80px',
            minWidth: 48,
            height: 4,
            borderRadius: '2px',
            overflow: 'hidden',
            bgcolor: 'var(--md-surface-container)',
          }}
        >
          <Box
            style={{ width: `${usedRatio * 100}%`, background: meterColor }}
            sx={{ height: '100%', borderRadius: '2px' }}
          />
        </Box>
      )}
      <Box
        component="span"
        sx={{ flexShrink: 0, color: 'text.secondary', whiteSpace: 'nowrap' }}
      >
        {usageText}
      </Box>
      {expiryText && (
        <Box
          component="span"
          sx={{
            display: { xs: 'none', md: 'inline' },
            flexShrink: 0,
            whiteSpace: 'nowrap',
          }}
        >
          {expiryText}
        </Box>
      )}
      <Box sx={{ display: 'flex', flexShrink: 0, ml: 'auto' }}>
        {current?.type === 'remote' && (
          <ButtonBase onClick={onUpdateProfile} disabled={updating} sx={linkSx}>
            {updating ? text('更新中…', 'Updating…') : text('同步', 'Sync')}
          </ButtonBase>
        )}
        <ButtonBase onClick={() => navigate('/profile')} sx={linkSx}>
          {current ? text('管理', 'Manage') : text('导入', 'Import')} →
        </ButtonBase>
      </Box>
    </Box>
  )
}
