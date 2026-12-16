import { MoreHorizRounded, CloseRounded } from '@mui/icons-material'
import { Box, IconButton, Menu, MenuItem, TextField } from '@mui/material'
import { useDebounceFn } from 'ahooks'
import { memo, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { useDesktopText } from '@/hooks/use-desktop-text'
import { useVerge } from '@/hooks/use-verge'
import delayManager from '@/services/delay'
import { DEFAULT_DELAY_URL } from '@/utils/delay'

import { BaseSearchBox, type SearchState } from '../base'

import type { ProxySortType } from './use-filter-sort'
import type { HeadState } from './use-head-state'

interface Props {
  url?: string
  groupName: string
  headState: HeadState
  onLocation: () => void
  onHeadState: (val: Partial<HeadState>) => void
}
export const ProxyGroupTools = memo(function ProxyGroupTools({
  url,
  groupName,
  headState,
  onHeadState,
  onLocation,
}: Props) {
  const { t } = useTranslation()
  const text = useDesktopText()
  const { verge } = useVerge()
  const {
    textState,
    testUrl,
    filterText,
    filterMatchCase,
    filterMatchWholeWord,
    filterUseRegularExpression,
    sortType,
    showType,
  } = headState
  const [anchor, setAnchor] = useState<HTMLElement | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const defaultUrl = verge?.default_latency_test?.trim() || DEFAULT_DELAY_URL
  useEffect(() => {
    delayManager.setUrl(groupName, testUrl?.trim() || url || defaultUrl)
  }, [groupName, testUrl, url, defaultUrl])
  const { run: applyFilter, flush: flushFilter } = useDebounceFn(
    (state: SearchState) =>
      onHeadState({
        filterText: state.text,
        filterMatchCase: state.matchCase,
        filterMatchWholeWord: state.matchWholeWord,
        filterUseRegularExpression: state.useRegularExpression,
      }),
    { wait: 180 },
  )
  useEffect(() => () => flushFilter(), [flushFilter])
  useEffect(() => {
    if (textState === 'url') inputRef.current?.focus()
  }, [textState])
  const action = (fn: () => void) => {
    setAnchor(null)
    fn()
  }
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
      {textState !== 'url' && (
        <BaseSearchBox
          defaultValue={filterText}
          matchCase={filterMatchCase}
          matchWholeWord={filterMatchWholeWord}
          useRegularExpression={filterUseRegularExpression}
          placeholder={text('搜索节点或协议', 'Search nodes')}
          onSearch={(_, state) => applyFilter(state)}
        />
      )}
      {textState === 'url' && (
        <TextField
          inputRef={inputRef}
          size="small"
          value={testUrl}
          onChange={(event) => onHeadState({ testUrl: event.target.value })}
          placeholder={t('proxies.page.placeholders.delayCheckUrl')}
          slotProps={{
            htmlInput: {
              'aria-label': t('proxies.page.placeholders.delayCheckUrl'),
            },
          }}
          fullWidth
        />
      )}
      {textState === 'url' && (
        <IconButton
          size="small"
          aria-label={t('shared.actions.close')}
          onClick={() => onHeadState({ textState: null })}
        >
          <CloseRounded fontSize="small" />
        </IconButton>
      )}
      <IconButton
        size="small"
        title={text('更多操作', 'More actions')}
        aria-label={text('更多操作', 'More actions')}
        aria-haspopup="menu"
        aria-expanded={Boolean(anchor)}
        onClick={(event) => setAnchor(event.currentTarget)}
      >
        <MoreHorizRounded fontSize="small" />
      </IconButton>
      <Menu
        anchorEl={anchor}
        open={Boolean(anchor)}
        onClose={() => setAnchor(null)}
      >
        <MenuItem onClick={() => action(() => onLocation())}>
          {t('proxies.page.tooltips.locate')}
        </MenuItem>
        {([0, 1, 2] as ProxySortType[]).map((value) => (
          <MenuItem
            key={value}
            selected={sortType === value}
            onClick={() => action(() => onHeadState({ sortType: value }))}
          >
            {
              [
                t('proxies.page.tooltips.sortDefault'),
                t('proxies.page.tooltips.sortDelay'),
                t('proxies.page.tooltips.sortName'),
              ][value]
            }
          </MenuItem>
        ))}
        <MenuItem
          onClick={() => action(() => onHeadState({ textState: 'url' }))}
        >
          {t('proxies.page.tooltips.delayCheckUrl')}
        </MenuItem>
        <MenuItem
          onClick={() => action(() => onHeadState({ showType: !showType }))}
        >
          {showType
            ? t('proxies.page.tooltips.showBasic')
            : t('proxies.page.tooltips.showDetail')}
        </MenuItem>
      </Menu>
    </Box>
  )
})
