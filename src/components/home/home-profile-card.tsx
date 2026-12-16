import { ButtonBase } from '@mui/material'
import { useNavigate } from 'react-router'

import { useDesktopText } from '@/hooks/use-desktop-text'
import { useProfiles } from '@/hooks/use-profiles'
import { useUpdateProfile } from '@/hooks/use-update-profile'
import parseTraffic from '@/utils/parse-traffic'
import { describeSubscription } from '@/utils/subscription'

// Subscription row for when the context panel, which shows the same, is hidden.
export const HomeProfileCard = () => {
  const text = useDesktopText()
  const navigate = useNavigate()
  const { current } = useProfiles()
  const { updating, update } = useUpdateProfile()
  const { total, used, ratio, daysLeft, expired, level } =
    describeSubscription(current)
  return (
    <div className="surface-card home-subscription">
      <b>{current?.name ?? text('还没有导入订阅', 'No subscription yet')}</b>
      {total > 0 && (
        <div className="usage-track">
          <span
            style={{
              width: `${ratio * 100}%`,
              background:
                level === 'ok' ? 'var(--accent)' : `var(--md-${level})`,
            }}
          />
        </div>
      )}
      {total > 0 && (
        <span>
          {parseTraffic(used).join(' ')} / {parseTraffic(total).join(' ')}
        </span>
      )}
      {daysLeft !== null && (
        <span>
          {expired
            ? text('已到期', 'Expired')
            : text(`剩余 ${daysLeft} 天`, `${daysLeft}d left`)}
        </span>
      )}
      <ButtonBase
        className="text-link"
        disabled={updating}
        onClick={() =>
          current?.type === 'remote'
            ? void update(current)
            : navigate('/profile')
        }
      >
        {updating
          ? text('更新中', 'Syncing')
          : current?.type === 'remote'
            ? text('更新', 'Sync')
            : text('管理', 'Open')}
      </ButtonBase>
    </div>
  )
}
