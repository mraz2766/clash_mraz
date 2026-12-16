import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

import {
  BaseEmpty,
  BasePage,
  BaseSearchBox,
  VirtualList,
  type VirtualListHandle,
} from '@/components/base'
import { ScrollTopButton } from '@/components/layout/scroll-top-button'
import { ProviderButton } from '@/components/rule/provider-button'
import RuleItem, { RuleHeader } from '@/components/rule/rule-item'
import { ruleTypeName } from '@/components/rule/rule-type'
import { useDesktopText } from '@/hooks/use-desktop-text'
import { usePageSearch } from '@/hooks/use-page-search'
import { useVisibility } from '@/hooks/use-visibility'
import { useAppRefreshers, useRulesData } from '@/providers/app-data-context'

const RulesPage = () => {
  const { t } = useTranslation()
  const { rules = [] } = useRulesData()
  const { refreshRules, refreshRuleProviders } = useAppRefreshers()
  const text = useDesktopText()
  const { searchState, hasSearch, match, onSearch } = usePageSearch('rules')
  const virtuosoRef = useRef<VirtualListHandle>(null)
  const [showScrollTop, setShowScrollTop] = useState(false)
  const pageVisible = useVisibility()

  // 在组件挂载时和页面获得焦点时刷新规则数据
  useEffect(() => {
    refreshRules()
    refreshRuleProviders()

    if (pageVisible) {
      refreshRules()
      refreshRuleProviders()
    }
  }, [refreshRules, refreshRuleProviders, pageVisible])

  // UI-only line numbers; the shared rules data stays immutable.
  const numberedRules = useMemo(
    () => rules.map((item, index) => ({ ...item, lineNo: index + 1 })),
    [rules],
  )
  const filteredRules = useMemo(
    () =>
      hasSearch
        ? numberedRules.filter(
            (item) =>
              match(item.payload ?? '') ||
              match(item.proxy) ||
              match(ruleTypeName(item.type)),
          )
        : numberedRules,
    [numberedRules, hasSearch, match],
  )

  const handleScroll = useCallback((e: Event) => {
    setShowScrollTop((e.target as HTMLElement).scrollTop > 100)
  }, [])

  const scrollToTop = () => {
    virtuosoRef.current?.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <BasePage
      full
      title={t('rules.page.title')}
      subtitle={
        hasSearch
          ? text(
              `找到 ${filteredRules.length} 条，共 ${rules.length} 条`,
              `${filteredRules.length} of ${rules.length} rules`,
            )
          : text(
              `${rules.length} 条，从上往下匹配`,
              `${rules.length} rules, matched from the top`,
            )
      }
      contentStyle={{
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        overflow: 'auto',
      }}
      header={<ProviderButton />}
    >
      <div className="page-filters">
        <BaseSearchBox
          defaultValue={searchState.text}
          {...searchState}
          onSearch={onSearch}
        />
      </div>

      {filteredRules.length > 0 ? (
        <>
          <RuleHeader
            labels={[
              '#',
              text('匹配内容', 'Match'),
              text('类型', 'Type'),
              text('策略', 'Policy'),
            ]}
          />
          <VirtualList
            ref={virtuosoRef}
            count={filteredRules.length}
            estimateSize={36}
            renderItem={(i) => <RuleItem value={filteredRules[i]} />}
            style={{ flex: 1, scrollbarGutter: 'stable' }}
            onScroll={handleScroll}
          />
          <ScrollTopButton onClick={scrollToTop} show={showScrollTop} />
        </>
      ) : (
        <BaseEmpty />
      )}
    </BasePage>
  )
}

export default RulesPage
