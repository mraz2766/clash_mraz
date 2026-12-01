import {
  CloudUploadOutlined,
  LaunchOutlined,
  StorageOutlined,
  UpdateOutlined,
} from '@mui/icons-material'
import {
  Box,
  Button,
  IconButton,
  LinearProgress,
  Link,
  Tooltip,
  Typography,
  alpha,
  keyframes,
  useTheme,
} from '@mui/material'
import { useLockFn } from 'ahooks'
import dayjs from 'dayjs'
import { useCallback, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'

import { useAppRefreshers } from '@/providers/app-data-context'
import { updateProfile } from '@/services/cmds'
import { showNotice } from '@/services/notice-service'
import { openExternalUrl } from '@/utils/open-external-url'
import parseTraffic from '@/utils/parse-traffic'

import { EnhancedCard } from './enhanced-card'

// 定义旋转动画
const round = keyframes`
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
`

const parseExpire = (expire?: number) => {
  if (!expire) return '-'
  return dayjs(expire * 1000).format('YYYY-MM-DD')
}

const openProfileHome = (url: string) => {
  void openExternalUrl(url).catch(showNotice.error)
}

// 使用类型定义，而不是导入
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
  desc?: string
  file?: string
  url?: string
  updated?: number
  extra?: ProfileExtra
  home?: string
  option?: any
}

interface HomeProfileCardProps {
  current: ProfileItem | null | undefined
  onProfileUpdated?: () => void
}

// 极简紧凑底部订阅条：保留关键流量、到期与刷新操作，消除多余行噪点
const ProfileDetails = ({
  current,
  onUpdateProfile,
  updating,
  onManage,
}: {
  current: ProfileItem
  onUpdateProfile: () => void
  updating: boolean
  onManage: () => void
}) => {
  const { t } = useTranslation()
  const theme = useTheme()

  const usedTraffic = useMemo(() => {
    if (!current.extra) return 0
    return current.extra.upload + current.extra.download
  }, [current.extra])

  const trafficPercentage = useMemo(() => {
    if (!current.extra || !current.extra.total || current.extra.total <= 0)
      return 0
    return Math.min(Math.round((usedTraffic / current.extra.total) * 100), 100)
  }, [current.extra, usedTraffic])

  const [usedVal, usedUnit] = parseTraffic(usedTraffic)
  const [totalVal, totalUnit] = parseTraffic(current.extra?.total || 0)

  return (
    <Box
      sx={{
        px: 2.75,
        py: 2,
        borderRadius: 'var(--radius-card)',
        backgroundColor: 'var(--surface-card-bg)',
        backgroundImage: 'var(--surface-card-highlight)',
        border: '1px solid var(--surface-card-border)',
        boxShadow: 'var(--surface-card-shadow)',
      }}
    >
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 1.5,
        }}
      >
        <Box
          sx={{ display: 'flex', alignItems: 'center', gap: 1.25, minWidth: 0 }}
        >
          <Box
            sx={{
              width: 32,
              height: 32,
              borderRadius: '10px',
              bgcolor: 'var(--md-surface-subtle)',
              color: 'text.secondary',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
              '& .MuiSvgIcon-root': { fontSize: 18 },
            }}
          >
            <CloudUploadOutlined />
          </Box>
          {current.home ? (
            <Link
              component="button"
              onClick={() => current.home && openProfileHome(current.home)}
              sx={{
                color: 'text.primary',
                textDecoration: 'none',
                display: 'inline-flex',
                alignItems: 'center',
                minWidth: 0,
                fontWeight: 600,
                fontSize: 14,
              }}
              title={current.name}
            >
              <Typography
                component="span"
                noWrap
                sx={{ fontWeight: 600, fontSize: 14 }}
              >
                {current.name}
              </Typography>
              <LaunchOutlined sx={{ ml: 0.5, fontSize: 13, opacity: 0.7 }} />
            </Link>
          ) : (
            <Typography noWrap sx={{ fontWeight: 600, fontSize: 14 }}>
              {current.name}
            </Typography>
          )}
          <Tooltip
            title={
              current.updated
                ? `${t('shared.labels.updateTime')}: ${dayjs(current.updated * 1000).format('YYYY-MM-DD HH:mm')}`
                : t('profiles.page.title')
            }
          >
            <IconButton
              size="small"
              onClick={onUpdateProfile}
              aria-label={t('shared.actions.refresh', 'Refresh')}
              sx={{ color: 'text.secondary' }}
            >
              <UpdateOutlined
                fontSize="small"
                sx={{
                  animation: updating
                    ? `${round} 1.5s linear infinite`
                    : 'none',
                }}
              />
            </IconButton>
          </Tooltip>
        </Box>

        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, ml: 'auto' }}>
          {current.extra && (
            <Typography
              variant="caption"
              color="text.secondary"
              sx={{
                fontVariantNumeric: 'tabular-nums',
                fontSize: 12,
                whiteSpace: 'nowrap',
              }}
            >
              {usedVal} {usedUnit} / {totalVal} {totalUnit} ({trafficPercentage}
              %)
              {current.extra.expire > 0 &&
                ` · ${parseExpire(current.extra.expire)}`}
            </Typography>
          )}
          <Button
            variant="text"
            size="small"
            onClick={onManage}
            endIcon={<StorageOutlined fontSize="small" />}
            sx={{ borderRadius: '999px', px: 1.25 }}
          >
            {t('layout.components.navigation.tabs.profiles')}
          </Button>
        </Box>
      </Box>

      {current.extra && (
        <LinearProgress
          variant="determinate"
          value={trafficPercentage}
          sx={{
            mt: 1.5,
            height: 4,
            borderRadius: 4,
            backgroundColor: alpha(theme.palette.primary.main, 0.12),
            '& .MuiLinearProgress-bar': {
              borderRadius: 4,
            },
          }}
        />
      )}
    </Box>
  )
}

// 提取空配置组件
const EmptyProfile = ({ onClick }: { onClick: () => void }) => {
  const { t } = useTranslation()

  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        py: 2.4,
        cursor: 'pointer',
        '&:hover': { bgcolor: 'action.hover' },
        borderRadius: 2,
      }}
      onClick={onClick}
    >
      <CloudUploadOutlined
        sx={{ fontSize: 60, color: 'primary.main', mb: 2 }}
      />
      <Typography variant="h6" gutterBottom>
        {t('profiles.page.actions.import')} {t('profiles.page.title')}
      </Typography>
      <Typography variant="body2" color="text.secondary">
        {t('profiles.components.card.labels.clickToImport')}
      </Typography>
    </Box>
  )
}

export const HomeProfileCard = ({
  current,
  onProfileUpdated,
}: HomeProfileCardProps) => {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { refreshAll } = useAppRefreshers()

  // 更新当前订阅
  const [updating, setUpdating] = useState(false)

  const onUpdateProfile = useLockFn(async () => {
    if (!current?.uid) return

    setUpdating(true)
    try {
      await updateProfile(current.uid, current.option)
      onProfileUpdated?.()

      // 刷新首页数据
      refreshAll()
    } catch (err) {
      showNotice.error(err, 3000)
    } finally {
      setUpdating(false)
    }
  })

  // 导航到订阅页面
  const goToProfiles = useCallback(() => {
    navigate('/profile')
  }, [navigate])

  if (current) {
    return (
      <ProfileDetails
        current={current}
        onUpdateProfile={onUpdateProfile}
        updating={updating}
        onManage={goToProfiles}
      />
    )
  }

  return (
    <EnhancedCard
      title={t('profiles.page.title')}
      icon={<CloudUploadOutlined />}
    >
      <EmptyProfile onClick={goToProfiles} />
    </EnhancedCard>
  )
}
