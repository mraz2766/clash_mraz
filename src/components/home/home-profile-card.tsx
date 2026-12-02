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

// Cycle-capacity style subscription quota card with segmented progress & hatched remainder.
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
  const hasQuota = Boolean(extra && extra.total > 0)
  const uploadBytes = extra?.upload ?? 0
  const downloadBytes = extra?.download ?? 0
  const totalBytes = extra?.total ?? 0
  const usedBytes = uploadBytes + downloadBytes
  const remainingBytes = Math.max(0, totalBytes - usedBytes)

  const downPct = hasQuota
    ? Math.min(100, (downloadBytes / totalBytes) * 100)
    : 0
  const upPct = hasQuota
    ? Math.min(100 - downPct, (uploadBytes / totalBytes) * 100)
    : 0
  const remainPct = hasQuota ? Math.max(0, 100 - downPct - upPct) : 100

  const [downVal, downUnit] = parseTraffic(downloadBytes)
  const [upVal, upUnit] = parseTraffic(uploadBytes)
  const [remVal, remUnit] = parseTraffic(remainingBytes)
  const [totalVal, totalUnit] = parseTraffic(totalBytes)

  const expiryText =
    extra && extra.expire > 0
      ? dayjs(extra.expire * 1000).format('YYYY-MM-DD')
      : null

  return (
    <Box
      className="home-subscription surface-card"
      sx={{
        p: 2,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        minWidth: 0,
      }}
    >
      <Box>
        <Box
          sx={{
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            gap: 1,
          }}
        >
          <Box sx={{ minWidth: 0 }}>
            <Typography
              noWrap
              sx={{ fontSize: 12, fontWeight: 600, color: 'text.primary' }}
            >
              {text('订阅流量配额', 'Subscription quota')}
            </Typography>
            <Typography
              noWrap
              sx={{ fontSize: 11, color: 'var(--md-text-muted)' }}
            >
              {current
                ? `${current.name || text('当前订阅', 'Current profile')}${
                    expiryText
                      ? ` · ${expiryText} ${text('到期', 'expires')}`
                      : ''
                  }`
                : text('还没有导入订阅', 'No profile imported')}
            </Typography>
          </Box>
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              gap: 0.75,
              flexShrink: 0,
            }}
          >
            {current?.type === 'remote' && (
              <ButtonBase
                onClick={onUpdateProfile}
                disabled={updating}
                sx={{
                  px: 1,
                  py: 0.4,
                  fontSize: 12,
                  borderRadius: '6px',
                  border: '1px solid var(--md-outline)',
                  color: 'text.secondary',
                  '&:hover': {
                    bgcolor: 'var(--md-hover)',
                    color: 'text.primary',
                  },
                }}
              >
                {updating ? text('更新中…', 'Updating…') : text('同步', 'Sync')}
              </ButtonBase>
            )}
            <ButtonBase
              onClick={() => navigate('/profile')}
              sx={{
                px: 1,
                py: 0.4,
                fontSize: 12,
                borderRadius: '6px',
                border: '1px solid var(--md-outline)',
                color: 'text.secondary',
                '&:hover': {
                  bgcolor: 'var(--md-hover)',
                  color: 'text.primary',
                },
              }}
            >
              {current ? text('管理', 'Manage') : text('导入', 'Import')} →
            </ButtonBase>
          </Box>
        </Box>

        <Box sx={{ mt: 1.5, display: 'flex', alignItems: 'baseline', gap: 1 }}>
          <Typography
            sx={{
              fontSize: 22,
              fontWeight: 600,
              lineHeight: 1.2,
              fontVariantNumeric: 'tabular-nums',
              color: 'text.primary',
            }}
          >
            {hasQuota
              ? `${totalVal} ${totalUnit}`
              : current
                ? text('不限流量', 'Unlimited')
                : '—'}
          </Typography>
          {hasQuota && (
            <Typography sx={{ fontSize: 12, color: 'var(--md-text-muted)' }}>
              {text('套餐总额度', 'Total quota')}
            </Typography>
          )}
        </Box>
      </Box>

      <Box sx={{ mt: 2 }}>
        {hasQuota ? (
          <>
            <Box
              sx={{
                display: 'grid',
                gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
                gap: 1,
                mb: 0.75,
                fontSize: 11,
                fontVariantNumeric: 'tabular-nums',
              }}
            >
              <Box sx={{ pl: 0.75, borderLeft: '1px solid var(--md-outline)' }}>
                <Typography
                  component="span"
                  sx={{ fontSize: 11, fontWeight: 600, color: 'text.primary' }}
                >
                  {Math.round(downPct)}%
                </Typography>{' '}
                <Typography
                  component="span"
                  sx={{ fontSize: 11, color: 'var(--md-text-muted)' }}
                >
                  {downVal}
                  {downUnit}
                </Typography>
              </Box>
              <Box sx={{ pl: 0.75, borderLeft: '1px solid var(--md-outline)' }}>
                <Typography
                  component="span"
                  sx={{ fontSize: 11, fontWeight: 600, color: 'text.primary' }}
                >
                  {Math.round(upPct)}%
                </Typography>{' '}
                <Typography
                  component="span"
                  sx={{ fontSize: 11, color: 'var(--md-text-muted)' }}
                >
                  {upVal}
                  {upUnit}
                </Typography>
              </Box>
              <Box sx={{ pl: 0.75, borderLeft: '1px solid var(--md-outline)' }}>
                <Typography
                  component="span"
                  sx={{ fontSize: 11, fontWeight: 600, color: 'text.primary' }}
                >
                  {Math.round(remainPct)}%
                </Typography>{' '}
                <Typography
                  component="span"
                  sx={{ fontSize: 11, color: 'var(--md-text-muted)' }}
                >
                  {remVal}
                  {remUnit}
                </Typography>
              </Box>
            </Box>

            <Box
              sx={{
                height: 14,
                width: '100%',
                borderRadius: '6px',
                overflow: 'hidden',
                display: 'flex',
                gap: '2px',
              }}
            >
              {downPct > 0 && (
                <Box
                  sx={{
                    width: `${downPct}%`,
                    bgcolor: 'var(--accent-blue)',
                    borderRadius: '6px 0 0 6px',
                  }}
                />
              )}
              {upPct > 0 && (
                <Box
                  sx={{ width: `${upPct}%`, bgcolor: 'var(--accent-amber)' }}
                />
              )}
              <Box
                className="hatch-surface"
                sx={{
                  flex: 1,
                  border: '1px solid var(--md-outline)',
                  borderRadius: downPct + upPct > 0 ? '0 6px 6px 0' : '6px',
                }}
              />
            </Box>

            <Box
              sx={{
                mt: 1.25,
                display: 'flex',
                flexWrap: 'wrap',
                gap: 2,
                fontSize: 11,
                color: 'var(--md-text-muted)',
              }}
            >
              <Box
                sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.75 }}
              >
                <Box
                  sx={{
                    width: 7,
                    height: 7,
                    borderRadius: '999px',
                    bgcolor: 'var(--accent-blue)',
                  }}
                />
                <span>{text('下载已用', 'Download')}</span>
              </Box>
              <Box
                sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.75 }}
              >
                <Box
                  sx={{
                    width: 7,
                    height: 7,
                    borderRadius: '999px',
                    bgcolor: 'var(--accent-amber)',
                  }}
                />
                <span>{text('上传已用', 'Upload')}</span>
              </Box>
              <Box
                sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.75 }}
              >
                <Box
                  sx={{
                    width: 7,
                    height: 7,
                    borderRadius: '999px',
                    bgcolor: 'var(--md-outline)',
                  }}
                />
                <span>{text('剩余可用', 'Remaining')}</span>
              </Box>
            </Box>
          </>
        ) : (
          <Box
            className="hatch-surface"
            sx={{
              height: 14,
              width: '100%',
              borderRadius: '6px',
              border: '1px solid var(--md-outline)',
            }}
          />
        )}
      </Box>
    </Box>
  )
}
