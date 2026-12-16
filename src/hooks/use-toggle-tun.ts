import { useSystemProxyState } from '@/hooks/use-system-proxy-state'
import { useSystemState } from '@/hooks/use-system-state'
import { useVerge } from '@/hooks/use-verge'
import { requestService } from '@/services/service-request'

/**
 * Turns the virtual adapter on or off. Returns false when the service has to be
 * installed first, which the user is then asked about.
 */
export const useToggleTun = () => {
  const { mutateVerge, patchVerge } = useVerge()
  const { isTunModeAvailable } = useSystemState()
  const { invalidateProxyState } = useSystemProxyState()
  return async (on: boolean) => {
    if (on && !isTunModeAvailable) {
      requestService({
        reason: 'tunNeedsService',
        restore: { enable_tun_mode: on },
      })
      return false
    }
    mutateVerge(
      (prev) => (prev ? { ...prev, enable_tun_mode: on } : prev),
      false,
    )
    await patchVerge({ enable_tun_mode: on })
    void invalidateProxyState()
    return true
  }
}
