import { Box, ButtonBase, Typography } from '@mui/material'
import { Search } from 'lucide-react'
import React, { type ReactNode } from 'react'

import { useWorkspaceChrome } from '@/components/layout/workspace-chrome-context'
import { useDesktopText } from '@/hooks/use-desktop-text'
import getSystem from '@/utils/get-system'

import { BaseErrorBoundary } from './base-error-boundary'

const OS = getSystem()

interface Props {
  title?: React.ReactNode // the page title
  header?: React.ReactNode // right-aligned topbar actions
  contentStyle?: React.CSSProperties
  children?: ReactNode
  full?: boolean
}

export const BasePage: React.FC<Props> = (props) => {
  const { title, header, contentStyle, full, children } = props
  const text = useDesktopText()
  const chrome = useWorkspaceChrome()

  return (
    <BaseErrorBoundary>
      <div className="base-page">
        <header data-tauri-drag-region="true" style={{ userSelect: 'none' }}>
          <Typography
            component="span"
            noWrap
            data-tauri-drag-region="true"
            sx={{
              minWidth: 0,
              flexShrink: 0,
              fontSize: 14,
              fontWeight: 600,
              letterSpacing: '-0.15px',
              color: 'text.primary',
            }}
          >
            {title}
          </Typography>

          {chrome && (
            <ButtonBase
              className="topbar-search-pill"
              data-tauri-drag-region="false"
              onClick={chrome.openCommandPalette}
              aria-label={text('搜索命令与节点', 'Search commands & nodes')}
              sx={{
                flex: '1 1 200px',
                maxWidth: 300,
                minWidth: 120,
                height: 32,
                px: 1.25,
                gap: 1,
                borderRadius: '8px',
                border: '1px solid var(--md-outline)',
                bgcolor: 'var(--md-surface-subtle)',
                color: 'var(--md-text-muted)',
                fontSize: 12,
                justifyContent: 'flex-start',
                transition: 'border-color var(--md-motion-fast)',
                '&:hover': {
                  borderColor: 'var(--md-text-muted)',
                  color: 'text.primary',
                },
              }}
            >
              <Search size={14} strokeWidth={2} style={{ flexShrink: 0 }} />
              <Box
                component="span"
                sx={{
                  flex: 1,
                  textAlign: 'left',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {text('搜索命令与节点…', 'Search commands & nodes…')}
              </Box>
              <Box
                component="kbd"
                sx={{
                  display: { xs: 'none', sm: 'inline-block' },
                  px: 0.75,
                  py: 0.15,
                  borderRadius: '4px',
                  fontFamily: 'inherit',
                  fontSize: 11,
                  fontWeight: 500,
                  lineHeight: 1.3,
                  bgcolor: 'var(--md-surface)',
                  border: '1px solid var(--md-outline)',
                  color: 'text.secondary',
                  flexShrink: 0,
                }}
              >
                {OS === 'macos' ? '⌘K' : 'Ctrl K'}
              </Box>
            </ButtonBase>
          )}

          <Box
            className="topbar-actions"
            data-tauri-drag-region="false"
            sx={{
              display: 'flex',
              alignItems: 'center',
              gap: 1,
              flexShrink: 0,
            }}
          >
            {header}
          </Box>
        </header>

        <div
          className={full ? 'base-container no-padding' : 'base-container'}
          style={{ backgroundColor: 'var(--md-bg)' }}
        >
          <section
            style={{
              backgroundColor: 'var(--md-bg)',
            }}
          >
            <div className="base-content" style={contentStyle}>
              {children}
            </div>
          </section>
        </div>
      </div>
    </BaseErrorBoundary>
  )
}
