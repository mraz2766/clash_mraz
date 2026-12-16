import { useLockFn } from 'ahooks'
import { useState } from 'react'

import { useAppRefreshers } from '@/providers/app-data-context'
import { updateProfile } from '@/services/cmds'
import { showNotice } from '@/services/notice-service'

import { useProfiles } from './use-profiles'

/** Refreshes one subscription and everything derived from it. */
export const useUpdateProfile = () => {
  const { mutateProfiles } = useProfiles()
  const { refreshAll } = useAppRefreshers()
  const [updating, setUpdating] = useState(false)
  const update = useLockFn(async (profile: IProfileItem) => {
    setUpdating(true)
    try {
      await updateProfile(profile.uid, profile.option)
      await mutateProfiles()
      await refreshAll()
    } catch (error) {
      showNotice.error(error, 3000)
    } finally {
      setUpdating(false)
    }
  })
  return { updating, update }
}
