import { useDesktopText } from '@/hooks/use-desktop-text'
import delayManager from '@/services/delay'
import { showNotice } from '@/services/notice-service'
import type { InteractableProxyMember } from '@/types/proxy-view'

export function useGroupDelayCheck() {
  const text = useDesktopText()
  return async (
    members: InteractableProxyMember[],
    group: string,
    timeout: number,
    concurrency?: number,
  ) => {
    const { allUdpTimedOut, udpCount, allTuicFailed } =
      await delayManager.checkListDelay(members, group, timeout, concurrency)
    if (allUdpTimedOut) {
      showNotice.info(
        text(
          `${group} 中的 ${udpCount} 个 UDP 节点测速均显示超时。建议重启光猫，待网络恢复后重试。`,
          `All ${udpCount} UDP nodes in ${group} timed out. Try restarting your fiber modem (ONT), then test again once the network is back online.`,
        ),
        8000,
      )
    } else if (allTuicFailed) {
      showNotice.info(
        text(
          `${group} 的 ${members.length} 个 TUIC 节点均未通过连接测试。TUIC 使用 UDP，TCP 端口可达仍可能连接失败。可换网络复测同一节点。`,
          `All ${members.length} TUIC nodes in ${group} failed the connection test. TUIC uses UDP, so TCP checks can still pass. Try the same node on another network.`,
        ),
        8000,
      )
    }
  }
}
