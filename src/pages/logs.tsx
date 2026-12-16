import { Button, IconButton, MenuItem } from '@mui/material'
import {
  ArrowDownWideNarrow,
  ArrowUpNarrowWide,
  Pause,
  Play,
} from 'lucide-react'
import { useEffect, useMemo, useRef } from 'react'
import { useTranslation } from 'react-i18next'

import {
  BaseEmpty,
  BasePage,
  BaseSearchBox,
  BaseStyledSelect,
  VirtualList,
  type VirtualListHandle,
} from '@/components/base'
import LogItem from '@/components/log/log-item'
import { useClashLog } from '@/hooks/use-clash-log'
import { useDesktopText } from '@/hooks/use-desktop-text'
import { useLogData } from '@/hooks/use-log-data'
import { usePageSearch } from '@/hooks/use-page-search'
import { buildHighlightRegex } from '@/utils/search-matcher'

const LogPage = () => {
  const { t } = useTranslation()
  const text = useDesktopText()
  const [clashLog, setClashLog] = useClashLog()
  const enableLog = clashLog.enable
  const logState = clashLog.logFilter
  const logOrder = clashLog.logOrder ?? 'asc'
  const isDescending = logOrder === 'desc'

  const { searchState, hasSearch, match, onSearch } = usePageSearch('logs')
  const highlight = useMemo(
    () => buildHighlightRegex(searchState.text, searchState),
    [searchState],
  )
  const {
    response: { data: logData },
    refreshGetClashLog,
  } = useLogData()

  const filterLogs = useMemo(() => {
    if (!logData || logData.length === 0) {
      return []
    }

    // Logs arrive in bursts; keep the original array when nothing is filtered.
    if (!hasSearch && logState === 'all') return logData

    return logData.filter((data) => {
      if (logState !== 'all' && !data.type.includes(logState)) return false
      return (
        !hasSearch || match(`${data.time || ''} ${data.type} ${data.payload}`)
      )
    })
  }, [logData, logState, hasSearch, match])

  const filteredLogs = useMemo(
    () => (isDescending ? [...filterLogs].reverse() : filterLogs),
    [filterLogs, isDescending],
  )

  const scrollRef = useRef({ isNearBottom: true })
  const virtuosoRef = useRef<VirtualListHandle>(null)

  useEffect(() => {
    if (!isDescending && scrollRef.current.isNearBottom) {
      virtuosoRef.current?.scrollToIndex(filteredLogs.length - 1, {
        behavior: 'smooth',
      })
    }
  }, [isDescending, filteredLogs.length])

  const handleLogLevelChange = (newLevel: LogFilter) => {
    setClashLog((pre) => ({ ...pre!, logFilter: newLevel }))
  }

  const handleToggleLog = async () => {
    setClashLog((pre) => ({ ...pre!, enable: !enableLog }))
  }

  const handleToggleOrder = () => {
    setClashLog((pre) => ({
      ...pre!,
      logOrder: pre!.logOrder === 'desc' ? 'asc' : 'desc',
    }))
  }

  return (
    <BasePage
      full
      title={t('logs.page.title')}
      subtitle={
        enableLog
          ? text(
              `${filteredLogs.length} 条，实时更新`,
              `${filteredLogs.length} entries, live`,
            )
          : text('已暂停', 'Paused')
      }
      contentStyle={{
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        overflow: 'auto',
      }}
      header={
        <>
          <IconButton
            title={t(
              enableLog ? 'shared.actions.pause' : 'shared.actions.resume',
            )}
            aria-label={t(
              enableLog ? 'shared.actions.pause' : 'shared.actions.resume',
            )}
            size="small"
            className="tool-button"
            onClick={handleToggleLog}
          >
            {enableLog ? (
              <Pause size={14} strokeWidth={1.8} />
            ) : (
              <Play size={14} strokeWidth={1.8} />
            )}
          </IconButton>
          <IconButton
            title={t(
              isDescending
                ? 'logs.actions.showAscending'
                : 'logs.actions.showDescending',
            )}
            aria-label={t(
              isDescending
                ? 'logs.actions.showAscending'
                : 'logs.actions.showDescending',
            )}
            size="small"
            className="tool-button"
            onClick={handleToggleOrder}
          >
            {isDescending ? (
              <ArrowDownWideNarrow size={14} strokeWidth={1.8} />
            ) : (
              <ArrowUpNarrowWide size={14} strokeWidth={1.8} />
            )}
          </IconButton>

          <Button
            variant="outlined"
            onClick={() => {
              refreshGetClashLog(true)
            }}
          >
            {t('shared.actions.clear')}
          </Button>
        </>
      }
    >
      <div className="page-filters">
        <BaseStyledSelect
          value={logState}
          onChange={(e) => handleLogLevelChange(e.target.value as LogFilter)}
        >
          <MenuItem value="all">{t('shared.filters.logLevels.all')}</MenuItem>
          <MenuItem value="debug">
            {t('shared.filters.logLevels.debug')}
          </MenuItem>
          <MenuItem value="info">{t('shared.filters.logLevels.info')}</MenuItem>
          <MenuItem value="warn">{t('shared.filters.logLevels.warn')}</MenuItem>
          <MenuItem value="err">{t('shared.filters.logLevels.error')}</MenuItem>
        </BaseStyledSelect>
        <BaseSearchBox
          defaultValue={searchState.text}
          {...searchState}
          onSearch={onSearch}
        />
      </div>

      {filteredLogs.length > 0 ? (
        <VirtualList
          ref={virtuosoRef}
          count={filteredLogs.length}
          estimateSize={30}
          renderItem={(i) => (
            <LogItem value={filteredLogs[i]} highlight={highlight} />
          )}
          onScroll={(event) => {
            const element = event.currentTarget as HTMLDivElement
            scrollRef.current.isNearBottom =
              element.scrollHeight - element.scrollTop - element.clientHeight <=
              20
          }}
          style={{
            flex: 1,
            borderTop: '1px solid var(--md-outline-soft)',
          }}
        />
      ) : (
        <BaseEmpty />
      )}
    </BasePage>
  )
}

export default LogPage
