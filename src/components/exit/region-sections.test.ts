import { expect, it } from 'vitest'

import type { ResolvedMemberOccurrence } from '@/components/proxy/use-filter-sort'

import { toSections } from './region-sections'

const node = (name: string, index: number) =>
  ({
    memberIndex: index,
    member: {
      kind: 'node',
      ref: { kind: 'node', name, recordId: name },
      node: { name },
    },
  }) as unknown as ResolvedMemberOccurrence
const outline = (...names: string[]) =>
  toSections(names.map(node)).map(({ title, cells }) => [
    title.zh,
    ...cells.map(({ label }) => label),
  ])

it('keeps the order of the list', () => {
  expect(outline('日　本3', '新加坡1', '日　本1')).toEqual([
    ['日本', '3', '1'],
    ['新加坡', '1'],
  ])
})

it('names a row after its city only when every node shares it', () => {
  expect(outline('首尔1', '首尔2')).toEqual([['首尔', '1', '2']])
  expect(outline('首尔1', '韩国 2')).toEqual([['韩国', '首尔 1', '2']])
})

it('puts names without a place last', () => {
  expect(outline('剩余流量：20 GB', '香港 01')).toEqual([
    ['香港', '01'],
    ['其他', '剩余流量：20 GB'],
  ])
})

it('gives longer labels more columns', () => {
  const [section] = toSections(
    ['日本 1', '日本 东京', '日本 大阪 IEPL 专线 01 | 2x'].map(node),
  )
  expect(section.cells.map(({ span }) => span)).toEqual([1, 2, 3])
})
