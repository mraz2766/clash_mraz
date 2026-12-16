import { useEffect, useReducer } from 'react'

import delayManager from '@/services/delay'
import type { ResolvedProxyMember } from '@/types/proxy-view'

/**
 * The latency of one node as each measurement arrives. Deliberately light:
 * a group can show hundreds of nodes at once.
 */
export const useMemberDelay = (member: ResolvedProxyMember, group: string) => {
  const [, update] = useReducer((count: number) => count + 1, 0)
  const { name } = member.ref
  useEffect(() => {
    delayManager.setListener(name, group, update)
    return () => delayManager.removeListener(name, group)
  }, [name, group])
  return delayManager.getDelayFix(member, group)
}
