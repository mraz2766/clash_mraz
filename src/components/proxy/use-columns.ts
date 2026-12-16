import { useEffect, useState } from 'react'

import { useVerge } from '@/hooks/use-verge'

const columnsFor = (width: number) => {
  if (width > 1920) return 5
  if (width > 1450) return 4
  if (width > 1024) return 3
  if (width >= 600) return 2
  return 1
}

/** Node columns from the layout setting; 6 or more picks by window width. */
export const useProxyColumns = () => {
  const { verge } = useVerge()
  const [width, setWidth] = useState(() => document.body.clientWidth)
  useEffect(() => {
    const onResize = () => setWidth(document.body.clientWidth)
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])
  const configured = verge?.proxy_layout_column || 1
  return configured > 0 && configured < 6 ? configured : columnsFor(width)
}
