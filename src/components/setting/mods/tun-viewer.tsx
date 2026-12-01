import {
  Box,
  Button,
  List,
  ListItem,
  ListItemText,
  TextField,
  Typography,
} from '@mui/material'
import { useLockFn } from 'ahooks'
import type { Ref } from 'react'
import { useImperativeHandle, useState } from 'react'
import { useTranslation } from 'react-i18next'

import {
  BaseDialog,
  BaseSplitChipEditor,
  TooltipIcon,
  DialogRef,
  Switch,
} from '@/components/base'
import { useClash } from '@/hooks/use-clash'
import { useVerge } from '@/hooks/use-verge'
import { enhanceProfiles } from '@/services/cmds'
import { showNotice } from '@/services/notice-service'
import getSystem from '@/utils/get-system'
import { areValidIpCidrs } from '@/utils/network'

import { StackModeSwitch } from './stack-mode-switch'

const OS = getSystem()
const DEFAULT_TUN_STACK = OS === 'windows' ? 'mixed' : 'gvisor'
const DEFAULT_TUN_DNS_HIJACK = ['any:53', 'tcp://any:53']
const DEFAULT_TUN_ROUTE_EXCLUDE_ADDRESS =
  OS === 'windows' ? ['192.168.0.0/16', '10.0.0.0/8', '172.16.0.0/12'] : []
const DEFAULT_TUN_MTU: number | undefined = OS === 'windows' ? undefined : 1500

const splitRouteExcludeAddress = (value: string) =>
  value
    .split(/[,\n;\r]+/)
    .map((item) => item.trim())
    .filter(Boolean)

export function TunViewer({ ref }: { ref?: Ref<DialogRef> }) {
  const { t } = useTranslation()

  const { clash, mutateClash, patchClash } = useClash()
  const { verge, mutateVerge, patchVerge } = useVerge()

  const [open, setOpen] = useState(false)
  const [values, setValues] = useState<{
    stack: string
    device: string
    autoRoute: boolean
    routeExcludeAddress: string
    autoRedirect: boolean
    autoDetectInterface: boolean
    dnsHijack: string[]
    strictRoute: boolean
    mtu: number | undefined
    autoManageSysproxy: boolean
  }>({
    stack: DEFAULT_TUN_STACK,
    device: OS === 'macos' ? 'utun1024' : 'Mihomo',
    autoRoute: true,
    routeExcludeAddress: DEFAULT_TUN_ROUTE_EXCLUDE_ADDRESS.join(','),
    autoRedirect: false,
    autoDetectInterface: true,
    dnsHijack: DEFAULT_TUN_DNS_HIJACK,
    strictRoute: false,
    mtu: DEFAULT_TUN_MTU,
    autoManageSysproxy: true,
  })

  const routeExcludeAddressItems = splitRouteExcludeAddress(
    values.routeExcludeAddress,
  )
  const routeExcludeAddressError =
    values.autoRoute &&
    routeExcludeAddressItems.length > 0 &&
    !areValidIpCidrs(routeExcludeAddressItems)
  const routeExcludeAddressHelperText = routeExcludeAddressError
    ? t('settings.modals.tun.messages.invalidRouteExcludeAddress')
    : t('settings.modals.tun.messages.routeExcludeAddressHint')

  useImperativeHandle(ref, () => ({
    open: () => {
      setOpen(true)
      const nextAutoRoute = clash?.tun['auto-route'] ?? true
      const rawAutoRedirect = clash?.tun['auto-redirect'] ?? false
      const computedAutoRedirect =
        OS === 'linux' ? (nextAutoRoute ? rawAutoRedirect : false) : false
      setValues({
        stack: clash?.tun.stack ?? DEFAULT_TUN_STACK,
        device: clash?.tun.device ?? (OS === 'macos' ? 'utun1024' : 'Mihomo'),
        autoRoute: nextAutoRoute,
        routeExcludeAddress: (
          clash?.tun['route-exclude-address'] ??
          DEFAULT_TUN_ROUTE_EXCLUDE_ADDRESS
        ).join(','),
        autoRedirect: computedAutoRedirect,
        autoDetectInterface: clash?.tun['auto-detect-interface'] ?? true,
        dnsHijack: clash?.tun['dns-hijack'] ?? DEFAULT_TUN_DNS_HIJACK,
        strictRoute: clash?.tun['strict-route'] ?? false,
        mtu: clash?.tun.mtu ?? DEFAULT_TUN_MTU,
        autoManageSysproxy: verge?.tun_auto_manage_sysproxy ?? true,
      })
    },
    close: () => setOpen(false),
  }))

  const onSave = useLockFn(async () => {
    try {
      const routeExcludeAddress = routeExcludeAddressItems

      if (routeExcludeAddressError) {
        showNotice.error(
          'settings.modals.tun.messages.invalidRouteExcludeAddress',
        )
        return
      }

      const normalizedDnsHijack = values.dnsHijack
        .map((item) => item.trim())
        .filter(Boolean)
      const normalizedMtu =
        typeof values.mtu === 'number' &&
        Number.isFinite(values.mtu) &&
        values.mtu > 0
          ? Math.trunc(values.mtu)
          : undefined

      const tun: IConfigData['tun'] = {
        stack: values.stack,
        device:
          values.device === ''
            ? OS === 'macos'
              ? 'utun1024'
              : 'Mihomo'
            : values.device,
        'auto-route': values.autoRoute,
        'route-exclude-address': routeExcludeAddress,
        ...(OS === 'linux'
          ? {
              'auto-redirect': values.autoRedirect,
            }
          : {}),
        'auto-detect-interface': values.autoDetectInterface,
        'dns-hijack': normalizedDnsHijack,
        'strict-route': values.strictRoute,
        ...(normalizedMtu !== undefined ? { mtu: normalizedMtu } : {}),
      }
      await patchClash({ tun })
      await mutateClash(
        (old) => ({
          ...old!,
          tun,
        }),
        false,
      )
      if (
        (verge?.tun_auto_manage_sysproxy ?? true) !== values.autoManageSysproxy
      ) {
        mutateVerge(
          (old) =>
            old
              ? { ...old, tun_auto_manage_sysproxy: values.autoManageSysproxy }
              : old,
          false,
        )
        await patchVerge({
          tun_auto_manage_sysproxy: values.autoManageSysproxy,
        })
      }
      setOpen(false)
      showNotice.success('settings.modals.tun.messages.applied')
      void enhanceProfiles().catch((err: any) => {
        showNotice.error(err)
      })
    } catch (err: any) {
      showNotice.error(err)
    }
  })

  return (
    <BaseDialog
      open={open}
      title={
        <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 1 }}>
          <Typography variant="h6">{t('settings.modals.tun.title')}</Typography>
          <Button
            variant="outlined"
            size="small"
            onClick={async () => {
              const tun: IConfigData['tun'] = {
                stack: DEFAULT_TUN_STACK,
                device: OS === 'macos' ? 'utun1024' : 'Mihomo',
                'auto-route': true,
                ...(OS === 'linux'
                  ? {
                      'auto-redirect': false,
                    }
                  : {}),
                'auto-detect-interface': true,
                'dns-hijack': DEFAULT_TUN_DNS_HIJACK,
                'route-exclude-address': DEFAULT_TUN_ROUTE_EXCLUDE_ADDRESS,
                'strict-route': false,
                ...(DEFAULT_TUN_MTU !== undefined
                  ? { mtu: DEFAULT_TUN_MTU }
                  : {}),
              }
              setValues({
                stack: DEFAULT_TUN_STACK,
                device: OS === 'macos' ? 'utun1024' : 'Mihomo',
                autoRoute: true,
                routeExcludeAddress:
                  DEFAULT_TUN_ROUTE_EXCLUDE_ADDRESS.join(','),
                autoRedirect: false,
                autoDetectInterface: true,
                dnsHijack: DEFAULT_TUN_DNS_HIJACK,
                strictRoute: false,
                mtu: DEFAULT_TUN_MTU,
                autoManageSysproxy: true,
              })
              await patchClash({ tun })
              await mutateClash(
                (old) => ({
                  ...old!,
                  tun,
                }),
                false,
              )
              if ((verge?.tun_auto_manage_sysproxy ?? true) !== true) {
                mutateVerge(
                  (old) =>
                    old ? { ...old, tun_auto_manage_sysproxy: true } : old,
                  false,
                )
                await patchVerge({ tun_auto_manage_sysproxy: true })
              }
            }}
          >
            {t('shared.actions.resetToDefault')}
          </Button>
        </Box>
      }
      contentSx={{ width: 450 }}
      okBtn={t('shared.actions.save')}
      cancelBtn={t('shared.actions.cancel')}
      onClose={() => setOpen(false)}
      onCancel={() => setOpen(false)}
      onOk={onSave}
    >
      <List>
        <ListItem sx={{ padding: '5px 2px' }}>
          <ListItemText primary={t('settings.modals.tun.fields.stack')} />
          <StackModeSwitch
            value={values.stack}
            onChange={(value) => {
              setValues((v) => ({
                ...v,
                stack: value,
              }))
            }}
          />
        </ListItem>

        <ListItem sx={{ padding: '5px 2px' }}>
          <ListItemText primary={t('settings.modals.tun.fields.device')} />
          <TextField
            autoComplete="new-password"
            size="small"
            autoCorrect="off"
            autoCapitalize="off"
            spellCheck="false"
            sx={{ width: 250 }}
            value={values.device}
            placeholder="Mihomo"
            onChange={(e) =>
              setValues((v) => ({ ...v, device: e.target.value }))
            }
          />
        </ListItem>

        <ListItem sx={{ padding: '5px 2px' }}>
          <ListItemText primary={t('settings.modals.tun.fields.autoRoute')} />
          <Switch
            edge="end"
            checked={values.autoRoute}
            onChange={(_, c) =>
              setValues((v) => ({
                ...v,
                autoRoute: c,
                autoRedirect: c ? v.autoRedirect : false,
              }))
            }
          />
        </ListItem>

        {OS === 'linux' && (
          <ListItem sx={{ padding: '5px 2px' }}>
            <ListItemText
              primary={t('settings.modals.tun.fields.autoRedirect')}
              sx={{ maxWidth: 'fit-content' }}
            />
            <TooltipIcon
              title={t('settings.modals.tun.tooltips.autoRedirect')}
              sx={{ opacity: values.autoRoute ? 0.7 : 0.3 }}
            />
            <Switch
              edge="end"
              checked={values.autoRedirect}
              onChange={(_, c) =>
                setValues((v) => ({
                  ...v,
                  autoRedirect: v.autoRoute ? c : v.autoRedirect,
                }))
              }
              disabled={!values.autoRoute}
              sx={{ marginLeft: 'auto' }}
            />
          </ListItem>
        )}

        <ListItem sx={{ padding: '5px 2px' }}>
          <ListItemText primary={t('settings.modals.tun.fields.strictRoute')} />
          <Switch
            edge="end"
            checked={values.strictRoute}
            onChange={(_, c) => setValues((v) => ({ ...v, strictRoute: c }))}
          />
        </ListItem>

        <ListItem sx={{ padding: '5px 2px' }}>
          <ListItemText
            primary={t('settings.modals.tun.fields.autoDetectInterface')}
          />
          <Switch
            edge="end"
            checked={values.autoDetectInterface}
            onChange={(_, c) =>
              setValues((v) => ({ ...v, autoDetectInterface: c }))
            }
          />
        </ListItem>

        <ListItem sx={{ padding: '5px 2px' }}>
          <ListItemText primary={t('settings.modals.tun.fields.dnsHijack')} />
          <TextField
            autoComplete="new-password"
            size="small"
            autoCorrect="off"
            autoCapitalize="off"
            spellCheck="false"
            sx={{ width: 250 }}
            value={values.dnsHijack.join(',')}
            placeholder={t('settings.modals.tun.tooltips.dnsHijack')}
            onChange={(e) =>
              setValues((v) => ({ ...v, dnsHijack: e.target.value.split(',') }))
            }
          />
        </ListItem>

        <ListItem sx={{ padding: '5px 2px' }}>
          <ListItemText primary={t('settings.modals.tun.fields.mtu')} />
          <TextField
            autoComplete="new-password"
            size="small"
            type="number"
            autoCorrect="off"
            autoCapitalize="off"
            spellCheck="false"
            sx={{ width: 250 }}
            value={values.mtu ?? ''}
            placeholder={OS === 'windows' ? '9000' : '1500'}
            onChange={(e) => {
              const raw = e.target.value.trim()
              const parsed = raw === '' ? undefined : parseInt(raw, 10)
              setValues((v) => ({
                ...v,
                mtu:
                  parsed !== undefined && Number.isFinite(parsed)
                    ? parsed
                    : undefined,
              }))
            }}
          />
        </ListItem>

        <ListItem sx={{ padding: '5px 2px' }}>
          <ListItemText
            primary={t('settings.modals.tun.fields.autoManageSysproxy')}
            sx={{ maxWidth: 'fit-content' }}
          />
          <TooltipIcon
            title={t('settings.modals.tun.tooltips.autoManageSysproxy')}
            sx={{ opacity: 0.7 }}
          />
          <Switch
            edge="end"
            checked={values.autoManageSysproxy}
            onChange={(_, c) =>
              setValues((v) => ({ ...v, autoManageSysproxy: c }))
            }
            sx={{ marginLeft: 'auto' }}
          />
        </ListItem>

        <BaseSplitChipEditor
          value={values.routeExcludeAddress}
          placeholder="192.168.0.0/16"
          ariaLabel={t('settings.modals.tun.fields.routeExcludeAddress')}
          disabled={!values.autoRoute}
          error={routeExcludeAddressError}
          helperText={routeExcludeAddressHelperText}
          onChange={(nextValue) =>
            setValues((v) => ({ ...v, routeExcludeAddress: nextValue }))
          }
          renderHeader={(modeToggle) => (
            <ListItem sx={{ padding: '5px 2px' }}>
              <ListItemText
                primary={t('settings.modals.tun.fields.routeExcludeAddress')}
              />
              {modeToggle ? (
                <Box sx={{ marginLeft: 'auto' }}>{modeToggle}</Box>
              ) : null}
            </ListItem>
          )}
        />
      </List>
    </BaseDialog>
  )
}
