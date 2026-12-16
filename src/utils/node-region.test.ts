import { expect, it } from 'vitest'

import { nodeTitle, placeNode, tidyNodeName } from './node-region'

const parts = (name: string) => {
  const { region, label } = placeNode(name)
  return [region?.id ?? null, label]
}

it('drops alignment padding but keeps real word breaks', () => {
  expect(tidyNodeName('日　本3')).toBe('日本3')
  expect(tidyNodeName(' 日本  东京 ')).toBe('日本 东京')
})

it.each([
  ['日　本3', 'JP', '3'],
  ['🇭🇰 香港 IEPL 01 | 2x', 'HK', 'IEPL 01 | 2x'],
  ['🇯🇵 日本 · 东京', 'JP', '东京'],
  ['US-West 02', 'US', 'West 02'],
  ['HK01', 'HK', '01'],
  ['美国(US) 洛杉矶', 'US', '洛杉矶'],
  ['印度尼西亚 1', 'ID', '1'],
  ['Los Angeles 4', 'US', '4'],
  ['新加坡', 'SG', ''],
])('places %s', (name, region, label) => {
  expect(parts(name)).toEqual([region, label])
})

it('keeps the city when the country is not written', () => {
  expect(placeNode('首尔2').place).toBe('首尔')
  expect(nodeTitle('首尔2')).toBe('首尔 2')
})

it('leaves names without a place alone', () => {
  expect(parts('自动选择')).toEqual([null, '自动选择'])
  expect(parts('Best in class')).toEqual([null, 'Best in class'])
  expect(parts('DIRECT')).toEqual([null, 'DIRECT'])
  expect(nodeTitle('剩余流量：20 GB')).toBe('剩余流量：20 GB')
})
