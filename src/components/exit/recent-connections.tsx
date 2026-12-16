import { useNavigate } from 'react-router'

import { RelativeTime } from '@/components/connection/connection-relative-time'
import { getConnectionStartTime } from '@/components/connection/connection-row-view'
import { useConnectionData } from '@/hooks/use-connection-data'
import { useDesktopText } from '@/hooks/use-desktop-text'
import { useNodeTitle } from '@/hooks/use-node-title'
import { useVisibility } from '@/hooks/use-visibility'

const COUNT = 3

// Proof that the switches above do something: where the last requests went.
export const RecentConnections = () => {
  const text = useDesktopText()
  const title = useNodeTitle()
  const navigate = useNavigate()
  const visible = useVisibility()
  const {
    response: { data },
  } = useConnectionData({ enabled: visible })
  const recent = [...data.activeConnections, ...data.closedConnections]
    .sort((a, b) => getConnectionStartTime(b) - getConnectionStartTime(a))
    .slice(0, COUNT)
  if (recent.length === 0) return null
  return (
    <section className="board-rows">
      <header>
        <h2>{text('刚刚经过', 'Just passed')}</h2>
        <button
          type="button"
          className="text-button"
          onClick={() => navigate('/connections')}
        >
          {text('全部连接', 'All connections')}
        </button>
      </header>
      {recent.map(({ id, metadata, chains, start }) => {
        const via = chains[0] ?? ''
        const direct = via === 'DIRECT'
        return (
          <div key={id} className="board-row">
            <span>{metadata.host || metadata.destinationIP}</span>
            <span data-quiet={direct || undefined}>
              {direct ? text('直连', 'Direct') : title(via)}
            </span>
            <span data-quiet>
              <RelativeTime start={start} />
            </span>
          </div>
        )
      })}
    </section>
  )
}
