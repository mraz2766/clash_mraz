import type { CSSProperties, ReactNode } from 'react'

import { BaseErrorBoundary } from './base-error-boundary'

interface Props {
  title?: ReactNode
  /** One quiet line under the title: counts, state, totals. */
  subtitle?: ReactNode
  /** Actions on the right of the title. */
  header?: ReactNode
  contentStyle?: CSSProperties
  children?: ReactNode
  /** The page fills the panel and scrolls its own list. */
  full?: boolean
}

export const BasePage = ({
  title,
  subtitle,
  header,
  contentStyle,
  full,
  children,
}: Props) => (
  <BaseErrorBoundary>
    <div className="base-page">
      {(title || header) && (
        <header>
          <div className="page-heading">
            <h1 className="page-title">{title}</h1>
            {subtitle && <div className="page-subtitle">{subtitle}</div>}
          </div>
          {header && <div className="page-actions">{header}</div>}
        </header>
      )}
      <div className={full ? 'base-container no-padding' : 'base-container'}>
        <section>
          <div className="base-content" style={contentStyle}>
            {children}
          </div>
        </section>
      </div>
    </div>
  </BaseErrorBoundary>
)
