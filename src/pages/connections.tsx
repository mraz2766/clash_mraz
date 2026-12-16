import { DeleteForeverRounded } from '@mui/icons-material'
import {
  Box,
  Button,
  Fab,
  IconButton,
  MenuItem,
  Tooltip,
  Zoom,
} from '@mui/material'
import { useLockFn } from 'ahooks'
import { Columns3, Rows3, Table2 } from 'lucide-react'
import { useCallback, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { closeAllConnections } from 'tauri-plugin-mihomo-api'

import {
  BaseDialog,
  BaseEmpty,
  BasePage,
  BaseSearchBox,
  BaseStyledSelect,
  VirtualList,
} from '@/components/base'
import { SegmentedControl } from '@/components/base/segmented-control'
import {
  ConnectionDetail,
  ConnectionDetailRef,
} from '@/components/connection/connection-detail'
import { ConnectionRowItem } from '@/components/connection/connection-row-item'
import {
  getConnectionStartTime,
  useConnectionRowViews,
} from '@/components/connection/connection-row-view'
import { ConnectionTable } from '@/components/connection/connection-table'
import { useConnectionData } from '@/hooks/use-connection-data'
import { useConnectionSetting } from '@/hooks/use-connection-setting'
import { useDesktopText } from '@/hooks/use-desktop-text'
import { usePageSearch } from '@/hooks/use-page-search'
import { useTrafficData } from '@/hooks/use-traffic-data'
import { useVisibility } from '@/hooks/use-visibility'
import parseTraffic from '@/utils/parse-traffic'

type OrderFunc = (list: IConnectionsItem[]) => IConnectionsItem[]

const ORDER_OPTIONS = [
  {
    id: 'default',
    labelKey: 'connections.components.order.default',
    fn: (list: IConnectionsItem[]) =>
      list.sort(
        (a, b) => getConnectionStartTime(b) - getConnectionStartTime(a),
      ),
  },
  {
    id: 'uploadSpeed',
    labelKey: 'connections.components.order.uploadSpeed',
    fn: (list: IConnectionsItem[]) =>
      list.sort((a, b) => (b.curUpload ?? 0) - (a.curUpload ?? 0)),
  },
  {
    id: 'downloadSpeed',
    labelKey: 'connections.components.order.downloadSpeed',
    fn: (list: IConnectionsItem[]) =>
      list.sort((a, b) => (b.curDownload ?? 0) - (a.curDownload ?? 0)),
  },
] as const

type OrderKey = (typeof ORDER_OPTIONS)[number]['id']

const orderFunctionMap = ORDER_OPTIONS.reduce<Record<OrderKey, OrderFunc>>(
  (acc, option) => {
    acc[option.id] = option.fn
    return acc
  },
  {} as Record<OrderKey, OrderFunc>,
)

type NetworkFilter = 'all' | 'tcp' | 'udp'

// Kept for the session, like the search text.
let lastNetworkFilter: NetworkFilter = 'all'

const EMPTY_CONNECTIONS: IConnectionsItem[] = []
const ConnectionsPage = () => {
  const { t } = useTranslation()
  const pageVisible = useVisibility()
  const { searchState, hasSearch, match, onSearch } =
    usePageSearch('connections')
  const [network, setNetwork] = useState(lastNetworkFilter)
  const [curOrderOpt, setCurOrderOpt] = useState<OrderKey>('default')
  const [connectionsType, setConnectionsType] = useState<'active' | 'closed'>(
    'active',
  )

  const {
    response: { data: connections },
    clearClosedConnections,
  } = useConnectionData({ enabled: pageVisible })
  const {
    response: { data: traffic },
  } = useTrafficData({ enabled: pageVisible })

  const [setting, setSetting] = useConnectionSetting()

  const isTableLayout = setting.layout === 'table'

  const [isColumnManagerOpen, setIsColumnManagerOpen] = useState(false)

  const selectedConnections =
    connectionsType === 'active'
      ? (connections?.activeConnections ?? EMPTY_CONNECTIONS)
      : (connections?.closedConnections ?? EMPTY_CONNECTIONS)

  const filterConn = useMemo(() => {
    const orderFunc = orderFunctionMap[curOrderOpt]

    const filtered =
      hasSearch || network !== 'all'
        ? selectedConnections.filter(({ metadata, chains }) => {
            if (network !== 'all' && metadata.network !== network) return false
            return (
              !hasSearch ||
              match(metadata.host || '') ||
              match(metadata.destinationIP || '') ||
              match(metadata.process || '') ||
              chains.some(match)
            )
          })
        : selectedConnections

    // The table sorts by its own columns.
    return isTableLayout ? filtered : orderFunc([...filtered])
  }, [
    selectedConnections,
    isTableLayout,
    hasSearch,
    network,
    match,
    curOrderOpt,
  ])

  const displayRows = useConnectionRowViews(
    isTableLayout ? EMPTY_CONNECTIONS : filterConn,
  )

  const detailRef = useRef<ConnectionDetailRef>(null!)

  const selectConnectionsType = useCallback(
    (type: 'active' | 'closed') => {
      if (type === connectionsType) return
      detailRef.current?.close()
      setIsColumnManagerOpen(false)
      setConnectionsType(type)
    },
    [connectionsType],
  )

  const showDetailById = useCallback(
    (id: string) => {
      const connection = filterConn.find((item) => item.id === id)
      if (connection) {
        detailRef.current?.open(connection, connectionsType === 'closed')
      }
    },
    [connectionsType, filterConn],
  )

  const text = useDesktopText()
  // Closing every connection interrupts downloads and streams, so ask first.
  const [confirmCloseAll, setConfirmCloseAll] = useState(false)
  const activeCount = connections?.activeConnections.length ?? 0
  const onCloseAll = useLockFn(async () => {
    setConfirmCloseAll(false)
    await closeAllConnections()
  })

  const selectNetwork = (next: NetworkFilter) => {
    lastNetworkFilter = next
    setNetwork(next)
  }
  const hasTableData = filterConn.length > 0

  return (
    <BasePage
      full
      title={
        <span style={{ whiteSpace: 'nowrap' }}>
          {t('connections.page.title')}
        </span>
      }
      contentStyle={{
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
        borderRadius: '8px',
        minHeight: 0,
      }}
      header={
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
          <Box
            sx={{
              mx: 1,
              fontSize: 13,
              color: 'text.secondary',
              fontVariantNumeric: 'tabular-nums',
              whiteSpace: 'nowrap',
            }}
          >
            {t('shared.labels.downloaded')}{' '}
            {parseTraffic(traffic?.downTotal || 0)}
            {' · '}
            {t('shared.labels.uploaded')} {parseTraffic(traffic?.upTotal || 0)}
          </Box>
          <IconButton
            size="small"
            aria-label={
              isTableLayout
                ? t('shared.actions.listView')
                : t('shared.actions.tableView')
            }
            sx={{
              width: 30,
              height: 30,
              color: 'var(--md-text-muted)',
              border: '1px solid var(--md-outline)',
              '&:hover': { color: 'text.primary', bgcolor: 'var(--md-hover)' },
            }}
            onClick={() =>
              setSetting((o) =>
                o?.layout !== 'table'
                  ? { ...o, layout: 'table' }
                  : { ...o, layout: 'list' },
              )
            }
          >
            {isTableLayout ? (
              <Rows3 size={15} strokeWidth={1.8} />
            ) : (
              <Table2 size={15} strokeWidth={1.8} />
            )}
          </IconButton>
          <Button
            size="small"
            variant="outlined"
            disabled={activeCount === 0}
            onClick={() => setConfirmCloseAll(true)}
          >
            <span style={{ whiteSpace: 'nowrap' }}>
              {t('shared.actions.closeAll')}
            </span>
          </Button>
        </Box>
      }
    >
      <Box
        sx={{
          pt: 1,
          mb: 0.5,
          minHeight: '36px',
          display: 'flex',
          alignItems: 'center',
          gap: 1,
          userSelect: 'text',
          position: 'sticky',
          top: 0,
          zIndex: 2,
        }}
      >
        {/* Same segmented control as the proxy and theme mode selectors. */}
        <SegmentedControl
          value={connectionsType}
          sx={{ mr: 1, flexShrink: 0, whiteSpace: 'nowrap' }}
          options={[
            {
              value: 'active',
              label: `${t('connections.components.actions.active')} ${connections?.activeConnections.length ?? 0}`,
            },
            {
              value: 'closed',
              label: `${t('connections.components.actions.closed')} ${connections?.closedConnections.length ?? 0}`,
            },
          ]}
          onChange={selectConnectionsType}
        />
        <SegmentedControl
          value={network}
          sx={{ mr: 1, flexShrink: 0, whiteSpace: 'nowrap' }}
          options={[
            { value: 'all', label: text('全部', 'All') },
            { value: 'tcp', label: 'TCP' },
            { value: 'udp', label: 'UDP' },
          ]}
          onChange={selectNetwork}
        />
        {!isTableLayout && (
          <BaseStyledSelect
            value={curOrderOpt}
            onChange={(e) => setCurOrderOpt(e.target.value as OrderKey)}
          >
            {ORDER_OPTIONS.map((option) => (
              <MenuItem key={option.id} value={option.id}>
                <span style={{ fontSize: 14 }}>{t(option.labelKey)}</span>
              </MenuItem>
            ))}
          </BaseStyledSelect>
        )}
        <Box
          sx={{
            flex: 1,
            display: 'flex',
            alignItems: 'center',
            '& > *': {
              flex: 1,
            },
          }}
        >
          <BaseSearchBox
            defaultValue={searchState.text}
            {...searchState}
            onSearch={onSearch}
          />
        </Box>
        {isTableLayout && hasTableData && (
          <Tooltip title={t('connections.components.columnManager.title')}>
            <IconButton
              size="small"
              aria-label={t('connections.components.columnManager.title')}
              onClick={() => setIsColumnManagerOpen(true)}
              sx={{ flex: '0 0 auto' }}
            >
              <Columns3 size={15} strokeWidth={1.8} />
            </IconButton>
          </Tooltip>
        )}
      </Box>

      {!hasTableData ? (
        <BaseEmpty />
      ) : isTableLayout ? (
        <ConnectionTable
          connections={filterConn}
          onShowDetail={showDetailById}
          columnManagerOpen={isColumnManagerOpen}
          onCloseColumnManager={() => setIsColumnManagerOpen(false)}
        />
      ) : (
        <VirtualList
          key={connectionsType}
          count={displayRows.length}
          estimateSize={56}
          renderItem={(i) => (
            <ConnectionRowItem
              row={displayRows[i]}
              closed={connectionsType === 'closed'}
              onShowDetail={showDetailById}
            />
          )}
          style={{
            flex: 1,
            borderTop: '1px solid var(--md-outline-soft)',
            WebkitOverflowScrolling: 'touch',
            overscrollBehavior: 'contain',
          }}
        />
      )}
      <ConnectionDetail ref={detailRef} />
      <Zoom
        in={connectionsType === 'closed' && filterConn.length > 0}
        unmountOnExit
      >
        <Fab
          size="medium"
          variant="extended"
          sx={{
            position: 'absolute',
            right: 16,
            bottom: isTableLayout ? 70 : 16,
          }}
          color="primary"
          onClick={() => clearClosedConnections()}
        >
          <DeleteForeverRounded sx={{ mr: 1 }} fontSize="small" />
          {t('shared.actions.clear')}
        </Fab>
      </Zoom>
      <BaseDialog
        open={confirmCloseAll}
        title={text('关闭全部连接？', 'Close all connections?')}
        okBtn={t('shared.actions.closeAll')}
        cancelBtn={t('shared.actions.cancel')}
        onOk={onCloseAll}
        onCancel={() => setConfirmCloseAll(false)}
        onClose={() => setConfirmCloseAll(false)}
      >
        {text(
          `将断开 ${activeCount} 个活跃连接，正在进行的下载、视频或通话可能会中断，应用会自动重新建立连接。`,
          `This disconnects ${activeCount} active connections. Downloads, videos or calls in progress may be interrupted; apps reconnect on their own.`,
        )}
      </BaseDialog>
    </BasePage>
  )
}

export default ConnectionsPage
