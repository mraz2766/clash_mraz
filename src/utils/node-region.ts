/**
 * Reads a place out of a node name, for grouping nodes by where they exit.
 * Only for display: core calls always use the raw name.
 */
interface Region {
  id: string
  zh: string
  en: string
  /** Fill behind white text, so every hue keeps a contrast above 5:1. */
  hue: string
}

interface Rule extends Region {
  /** Country words, removed from the label because the row already names it. */
  words: string[]
  /** Cities stand in for the country and stay in the label. */
  cities: string[]
  codes: string[]
}

const rule = (
  id: string,
  zh: string,
  en: string,
  hue: string,
  words: string[],
  cities: string[] = [],
  codes: string[] = [id],
): Rule => ({ id, zh, en, hue, words: [zh, en, ...words], cities, codes })

const RULES: Rule[] = [
  rule(
    'HK',
    '香港',
    'Hong Kong',
    '#62398f',
    ['HongKong'],
    ['九龙', '九龍', '新界'],
    ['HK', 'HKG'],
  ),
  rule('MO', '澳门', 'Macau', '#8a3a5c', ['澳門', 'Macao']),
  rule(
    'TW',
    '台湾',
    'Taiwan',
    '#2c6a4b',
    ['台灣', '臺灣'],
    ['台北', '新北', '彰化', 'Taipei'],
    ['TW', 'TWN'],
  ),
  rule(
    'JP',
    '日本',
    'Japan',
    '#7a2945',
    [],
    ['东京', '東京', '大阪', '埼玉', 'Tokyo', 'Osaka'],
    ['JP', 'JPN'],
  ),
  rule(
    'KR',
    '韩国',
    'South Korea',
    '#28418c',
    ['韓國', 'Korea'],
    ['首尔', '首爾', '春川', 'Seoul'],
    ['KR', 'KOR'],
  ),
  rule(
    'SG',
    '新加坡',
    'Singapore',
    '#0d5f57',
    ['狮城', '獅城'],
    [],
    ['SG', 'SGP'],
  ),
  rule(
    'US',
    '美国',
    'United States',
    '#1f5c7d',
    ['美國', 'America', 'USA'],
    [
      '洛杉矶',
      '洛杉磯',
      '圣何塞',
      '聖何塞',
      '硅谷',
      '西雅图',
      '西雅圖',
      '纽约',
      '紐約',
      '芝加哥',
      '达拉斯',
      '凤凰城',
      'Los Angeles',
      'San Jose',
      'Seattle',
      'New York',
      'Chicago',
      'Dallas',
    ],
    ['US'],
  ),
  rule(
    'CA',
    '加拿大',
    'Canada',
    '#8c3527',
    [],
    ['多伦多', '温哥华', '蒙特利尔', 'Toronto', 'Vancouver'],
  ),
  rule(
    'GB',
    '英国',
    'United Kingdom',
    '#2f3f75',
    ['英國', 'Britain', 'England'],
    ['伦敦', '倫敦', 'London'],
    ['UK'], // not GB, which names data volumes far more often
  ),
  rule(
    'DE',
    '德国',
    'Germany',
    '#5d4a1e',
    ['德國'],
    ['法兰克福', 'Frankfurt'],
    ['DE', 'DEU'],
  ),
  rule(
    'FR',
    '法国',
    'France',
    '#34508a',
    ['法國'],
    ['巴黎', 'Paris'],
    ['FR', 'FRA'],
  ),
  rule(
    'NL',
    '荷兰',
    'Netherlands',
    '#8f4117',
    ['荷蘭'],
    ['阿姆斯特丹', 'Amsterdam'],
  ),
  rule(
    'CH',
    '瑞士',
    'Switzerland',
    '#8a2f33',
    [],
    ['苏黎世', 'Zurich'],
    ['CH', 'CHE'],
  ),
  rule('SE', '瑞典', 'Sweden', '#2b5f86', []),
  rule('IT', '意大利', 'Italy', '#3d6234', ['義大利'], ['米兰', 'Milan']),
  rule('ES', '西班牙', 'Spain', '#8c4a1c', [], ['马德里', 'Madrid']),
  rule('PL', '波兰', 'Poland', '#8b3048', ['波蘭']),
  rule('UA', '乌克兰', 'Ukraine', '#3a5a91', ['烏克蘭']),
  rule(
    'RU',
    '俄罗斯',
    'Russia',
    '#46506b',
    ['俄羅斯'],
    ['莫斯科', 'Moscow'],
    ['RU', 'RUS'],
  ),
  rule(
    'TR',
    '土耳其',
    'Turkey',
    '#8b2e3a',
    ['Türkiye'],
    ['伊斯坦布尔', 'Istanbul'],
    ['TR', 'TUR'],
  ),
  rule(
    'AE',
    '阿联酋',
    'UAE',
    '#6b4d1b',
    ['阿聯酋'],
    ['迪拜', '杜拜', 'Dubai'],
    ['AE'],
  ),
  rule(
    'IN',
    '印度',
    'India',
    '#8b451b',
    [],
    ['孟买', '孟買', 'Mumbai'],
    ['IN', 'IND'],
  ),
  rule(
    'ID',
    '印尼',
    'Indonesia',
    '#7b3a2c',
    ['印度尼西亚', '印度尼西亞'],
    ['雅加达', 'Jakarta'],
  ),
  rule(
    'MY',
    '马来西亚',
    'Malaysia',
    '#33567a',
    ['馬來西亞', '大马'],
    ['吉隆坡'],
    ['MY', 'MYS'],
  ),
  rule(
    'TH',
    '泰国',
    'Thailand',
    '#5a3d86',
    ['泰國'],
    ['曼谷', 'Bangkok'],
    ['TH', 'THA'],
  ),
  rule(
    'VN',
    '越南',
    'Vietnam',
    '#7d3524',
    [],
    ['胡志明', '河内', 'Hanoi'],
    ['VN', 'VNM'],
  ),
  rule(
    'PH',
    '菲律宾',
    'Philippines',
    '#27567f',
    ['菲律賓'],
    ['马尼拉', 'Manila'],
    ['PH', 'PHL'],
  ),
  rule(
    'AU',
    '澳大利亚',
    'Australia',
    '#2a6157',
    ['澳洲', '澳大利亞'],
    ['悉尼', '墨尔本', 'Sydney', 'Melbourne'],
    ['AU', 'AUS'],
  ),
  rule('NZ', '新西兰', 'New Zealand', '#3b5b50', ['新西蘭', '紐西蘭']),
  rule(
    'BR',
    '巴西',
    'Brazil',
    '#356130',
    [],
    ['圣保罗', 'São Paulo', 'Sao Paulo'],
    ['BR', 'BRA'],
  ),
  rule('AR', '阿根廷', 'Argentina', '#356486', []),
]

const CJK = /[㐀-鿿]/
const escape = (word: string) => word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const wordPattern = (word: string) =>
  CJK.test(word) ? escape(word) : `(?<![A-Za-z])${escape(word)}(?![A-Za-z])`
const flagOf = (id: string) =>
  String.fromCodePoint(...[...id].map((c) => 0x1f1a5 + c.charCodeAt(0)))

// Longest first, so 印度尼西亚 is not read as 印度.
const longestFirst = (words: string[]) =>
  [...words].sort((a, b) => b.length - a.length).map(wordPattern)
const countryLength = (name: string, pattern: RegExp) =>
  name.match(pattern)?.[0].length ?? 0

const COMPILED = RULES.map((region) => ({
  region,
  flag: flagOf(region.id),
  country: new RegExp(longestFirst(region.words).join('|'), 'gi'),
  // Upper case only: "in", "my" and "us" are ordinary words.
  code: new RegExp(
    `(?<![A-Za-z])(?:${region.codes.join('|')})(?![A-Za-z])`,
    'g',
  ),
  city: region.cities.length
    ? new RegExp(longestFirst(region.cities).join('|'), 'i')
    : null,
}))

/** One space between parts: full-width padding is for aligning text editors. */
export const tidyNodeName = (name: string) =>
  name
    // A full-width space inside 日本 is padding, unlike the one in “日本 东京”.
    .replace(/([\u3400-\u9fff])\u3000+(?=[\u3400-\u9fff])/g, '$1')
    .replace(/(?:\s|\u200b|\u200c|\u200d|\ufe0f)+/g, ' ')
    .trim()

export interface PlacedName {
  region: Region | null
  /** The place as the name spells it, e.g. 首尔 for a node in Korea. */
  place: string
  /** What tells this node from others in the same place. */
  label: string
}

const trimLabel = (label: string) =>
  label
    .replace(/[\p{Extended_Pictographic}\u{1f1e6}-\u{1f1ff}]/gu, ' ')
    .replace(/\(\s*\)|\[\s*\]|【\s*】|（\s*）/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^[\s\-_|·•,:：/]+|[\s\-_|·•,:：/]+$/g, '')

const cache = new Map<string, PlacedName>()

const read = (raw: string): PlacedName => {
  const name = tidyNodeName(raw)
  let best: {
    at: number
    rank: number
    entry: (typeof COMPILED)[number]
  } | null = null
  for (const entry of COMPILED) {
    // A written country beats a flag or code, and both beat a city.
    const hits = [
      name.search(entry.country),
      name.indexOf(entry.flag),
      name.search(entry.code),
      entry.city ? name.search(entry.city) : -1,
    ]
    const rank = hits.findIndex((at) => at >= 0)
    if (rank < 0) continue
    const at = hits[rank]
    const better =
      !best ||
      rank < best.rank ||
      (rank === best.rank &&
        (at < best.at ||
          (at === best.at &&
            countryLength(name, entry.country) >
              countryLength(name, best.entry.country))))
    if (better) best = { at, rank, entry }
  }
  if (!best) return { region: null, place: '', label: trimLabel(name) || name }

  const { region, flag, country, code, city } = best.entry
  let rest = name.replaceAll(flag, ' ').replace(country, ' ').replace(code, ' ')
  let place = region.zh
  if (best.rank === 3 && city) {
    place = city.exec(name)?.[0] ?? place
    rest = rest.replace(city, ' ')
  }
  return { region, place, label: trimLabel(rest) }
}

export const placeNode = (raw: string): PlacedName => {
  const known = cache.get(raw)
  if (known) return known
  // Names change only with the subscription; the bound is for long sessions.
  if (cache.size > 5000) cache.clear()
  const placed = read(raw)
  cache.set(raw, placed)
  return placed
}

/** The name shown in large type, e.g. "日本 3"; untouched when no place is found. */
export const nodeTitle = (raw: string, zh = true) => {
  const { region, place, label } = placeNode(raw)
  if (!region) return label
  const where = place === region.zh && !zh ? region.en : place
  return label ? `${where} ${label}` : where
}
