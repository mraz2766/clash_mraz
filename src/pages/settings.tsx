import { SearchRounded } from '@mui/icons-material'
import {
  Box,
  ButtonBase,
  InputAdornment,
  TextField,
  Typography,
} from '@mui/material'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSearchParams } from 'react-router'

import { BasePage } from '@/components/base'
import SettingClash from '@/components/setting/setting-clash'
import SettingSystem from '@/components/setting/setting-system'
import SettingVergeAdvanced from '@/components/setting/setting-verge-advanced'
import SettingVergeBasic from '@/components/setting/setting-verge-basic'
import {
  SettingsFilterContext,
  type SettingsCategory,
} from '@/components/setting/settings-filter'
import { useDesktopText } from '@/hooks/use-desktop-text'
import { showNotice } from '@/services/notice-service'

const SettingPage = () => {
  const { t } = useTranslation()
  const text = useDesktopText()
  const [searchParams, setSearchParams] = useSearchParams()
  const requestedCategory = searchParams.get('category')
  const category: SettingsCategory =
    requestedCategory &&
    ['general', 'appearance', 'network', 'backup', 'advanced'].includes(
      requestedCategory,
    )
      ? (requestedCategory as SettingsCategory)
      : 'general'
  const [query, setQuery] = useState('')
  const filter = useMemo(() => ({ category, query }), [category, query])
  const tabs = [
    ['general', text('通用', 'General')],
    ['appearance', text('外观', 'Appearance')],
    ['network', text('网络', 'Network')],
    ['backup', text('备份', 'Backup')],
    ['advanced', text('高级', 'Advanced')],
  ] as const
  const onError = (error: Error) => showNotice.error(error)
  return (
    <BasePage title={t('settings.page.title')} contentStyle={{ maxWidth: 920 }}>
      <Box className="settings-layout">
        <Box className="settings-nav">
          <TextField
            size="small"
            fullWidth
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={text('搜索设置', 'Search')}
            slotProps={{
              input: {
                startAdornment: (
                  <InputAdornment position="start">
                    <SearchRounded sx={{ fontSize: 16 }} />
                  </InputAdornment>
                ),
              },
              htmlInput: {
                'aria-label': text('搜索所有设置', 'Search all settings'),
              },
            }}
          />
          <Box
            role="tablist"
            aria-orientation="vertical"
            aria-label={text('设置分类', 'Settings categories')}
            sx={{
              display: 'flex',
              flexDirection: 'column',
              gap: 0.25,
              mt: 1.5,
            }}
          >
            {tabs.map(([value, label]) => {
              const selected = value === category && !query.trim()
              return (
                <ButtonBase
                  key={value}
                  role="tab"
                  id={`settings-${value}`}
                  aria-selected={value === category}
                  aria-controls="settings-panel"
                  onClick={() => {
                    setSearchParams(
                      (previous) => {
                        previous.set('category', value)
                        return previous
                      },
                      { replace: true },
                    )
                    setQuery('')
                  }}
                  sx={{
                    justifyContent: 'flex-start',
                    height: 32,
                    px: 1.25,
                    borderRadius: 'var(--radius-control)',
                    fontSize: 13,
                    fontWeight: selected ? 500 : 400,
                    color: selected ? 'text.primary' : 'text.secondary',
                    bgcolor: selected ? 'var(--md-hover)' : 'transparent',
                    '&:hover': { bgcolor: 'var(--md-hover)' },
                  }}
                >
                  {label}
                </ButtonBase>
              )
            })}
          </Box>
        </Box>
        <SettingsFilterContext value={filter}>
          <Box
            className="settings-results"
            id="settings-panel"
            role="tabpanel"
            aria-labelledby={`settings-${category}`}
          >
            <SettingSystem onError={onError} />
            <SettingVergeBasic onError={onError} />
            <SettingClash onError={onError} />
            <SettingVergeAdvanced onError={onError} />
            <Typography
              className="settings-empty"
              role="status"
              color="text.secondary"
            >
              {text(
                '没有找到匹配设置，请尝试其他关键词。',
                'No matching settings. Try another keyword.',
              )}
            </Typography>
          </Box>
        </SettingsFilterContext>
      </Box>
    </BasePage>
  )
}
export default SettingPage
