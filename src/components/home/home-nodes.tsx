import { ButtonBase } from '@mui/material'
import { Check } from 'lucide-react'
import { useNavigate } from 'react-router'

import { setFocusedGroup } from '@/components/proxy/focused-group'
import { LatencyMeter } from '@/components/shared/latency-meter'
import { useDesktopText } from '@/hooks/use-desktop-text'
import delayManager from '@/services/delay'
import { memberDetails } from '@/types/proxy-view'

import type { CurrentExit } from './use-current-exit'

// The first nodes of the chosen group, for switching without leaving home.
export const HomeNodes = ({ exit }: { exit: CurrentExit }) => {
  const text = useDesktopText()
  const navigate = useNavigate()
  if (exit.nodes.length === 0) return null
  return (
    <section
      className="surface-card home-nodes"
      aria-label={text('节点', 'Nodes')}
    >
      <div className="home-section-head">
        <h2>{text('节点', 'Nodes')}</h2>
        <ButtonBase
          className="text-link"
          onClick={() => {
            setFocusedGroup(exit.groupName)
            navigate('/proxies')
          }}
        >
          {text(`全部 ${exit.nodeCount} 个`, `All ${exit.nodeCount}`)}
        </ButtonBase>
      </div>
      {exit.nodes.map((option) => {
        const selected = option.value === exit.selectedValue
        return (
          <ButtonBase
            key={option.value}
            className="home-node"
            aria-pressed={selected}
            onClick={() => exit.selectNode(option.value)}
          >
            <b>{option.name}</b>
            <small>{memberDetails(option.member)?.type}</small>
            {selected && (
              <span className="home-node__current">
                <Check size={13} strokeWidth={2.6} />
                {text('当前', 'Current')}
              </span>
            )}
            <LatencyMeter
              delay={delayManager.getDelayFix(option.member, exit.groupName)}
              timeout={exit.timeout}
              trackWidth={96}
            />
          </ButtonBase>
        )
      })}
    </section>
  )
}
