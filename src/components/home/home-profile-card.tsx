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
  fontSize: 12,
  color: 'var(--md-text-muted)',
  borderRadius: 'var(--radius-xs)',
  px: 0.5,
  '&:hover': { color: 'text.primary' },
} as const

// Subscription as one muted line: usage, expiry and two text actions.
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

  const parts: string[] = []
  if (current) {
    parts.push(current.name || text('当前订阅', 'Current profile'))
    const extra = current.extra
    if (extra && extra.total > 0) {
      const [used, usedUnit] = parseTraffic(extra.upload + extra.download)
      const [total, totalUnit] = parseTraffic(extra.total)
      parts.push(
        `${text('已用', 'Used')} ${used} ${usedUnit} / ${total} ${totalUnit}`,
      )
    }
    if (extra && extra.expire > 0) {
      const date = dayjs(extra.expire * 1000).format('YYYY-MM-DD')
      parts.push(text(`${date} 到期`, `expires ${date}`))
    }
  }

  return (
    <Box
      className="home-subscription"
      sx={{ display: 'flex', alignItems: 'center', gap: 1, minWidth: 0 }}
    >
      <Typography
        noWrap
        sx={{ fontSize: 12, color: 'var(--md-text-muted)', minWidth: 0 }}
      >
        {current ? parts.join(' · ') : text('还没有订阅', 'No profile yet')}
      </Typography>
      <Box sx={{ flex: 1 }} />
      {current?.type === 'remote' && (
        <ButtonBase sx={linkSx} onClick={onUpdateProfile} disabled={updating}>
          {updating ? text('更新中…', 'Updating…') : text('更新', 'Update')}
        </ButtonBase>
      )}
      <ButtonBase sx={linkSx} onClick={() => navigate('/profile')}>
        {current ? text('管理', 'Manage') : text('导入订阅', 'Import')} →
      </ButtonBase>
    </Box>
  )
}
