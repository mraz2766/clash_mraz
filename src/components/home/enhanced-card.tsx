import { Box, Typography, useTheme } from '@mui/material'
import React, { forwardRef, ReactNode } from 'react'

// 自定义卡片组件接口
interface EnhancedCardProps {
  title: ReactNode
  icon: ReactNode
  action?: ReactNode
  children: ReactNode
  iconColor?: 'primary' | 'secondary' | 'error' | 'warning' | 'info' | 'success'
  minHeight?: number | string
  noContentPadding?: boolean
}

// 自定义卡片组件
export const EnhancedCard = forwardRef<HTMLElement, EnhancedCardProps>(
  (
    {
      title,
      icon,
      action,
      children,
      iconColor,
      minHeight,
      noContentPadding = false,
    },
    ref,
  ) => {
    const theme = useTheme()

    // 统一的标题截断样式
    const titleTruncateStyle = {
      minWidth: 0,
      maxWidth: '100%',
      overflow: 'hidden',
      textOverflow: 'ellipsis',
      whiteSpace: 'nowrap',
      display: 'block',
    }

    return (
      <Box
        sx={{
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          borderRadius: 'var(--radius-card)',
          backgroundColor: 'var(--surface-card-bg)',
          backgroundImage: 'var(--surface-card-highlight)',
          border: '1px solid var(--surface-card-border)',
          boxShadow: 'var(--surface-card-shadow)',
        }}
        ref={ref}
      >
        <Box
          sx={{
            px: 2.75,
            pt: 2.25,
            pb: 1,
            minHeight: 38,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              minWidth: 0,
              flex: 1,
              overflow: 'hidden',
            }}
          >
            <Box
              sx={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                borderRadius: 1.5,
                width: 24,
                height: 24,
                mr: 1,
                flexShrink: 0,
                backgroundColor: 'transparent',
                '& .MuiSvgIcon-root': { fontSize: 19 },
                color: iconColor
                  ? theme.palette[iconColor].main
                  : theme.palette.text.secondary,
              }}
            >
              {icon}
            </Box>
            <Box sx={{ minWidth: 0, flex: 1 }}>
              {typeof title === 'string' ? (
                <Typography
                  variant="h6"
                  sx={{
                    ...titleTruncateStyle,
                    fontWeight: 600,
                    fontSize: 15,
                  }}
                  title={title}
                >
                  {title}
                </Typography>
              ) : (
                <Box sx={titleTruncateStyle}>{title}</Box>
              )}
            </Box>
          </Box>
          {action && <Box sx={{ ml: 0.75, flexShrink: 0 }}>{action}</Box>}
        </Box>
        <Box
          sx={{
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            px: noContentPadding ? 0 : 2.75,
            pt: noContentPadding ? 0 : 1,
            pb: noContentPadding ? 0 : 2.5,
            ...(minHeight && { minHeight }),
          }}
        >
          {children}
        </Box>
      </Box>
    )
  },
)
