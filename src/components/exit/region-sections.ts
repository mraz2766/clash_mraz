import type { ResolvedMemberOccurrence } from '@/components/proxy/use-filter-sort'
import { stripLeadingEmoji } from '@/utils/display'
import { placeNode } from '@/utils/node-region'

export interface BoardCell extends ResolvedMemberOccurrence {
  label: string
  /** Columns the cell takes; a bare number needs only one. */
  span: 1 | 2 | 3
}

export interface BoardSection {
  key: string
  kind: 'region' | 'groups' | 'other'
  title: { zh: string; en: string }
  cells: BoardCell[]
}

const spanOf = (label: string): BoardCell['span'] => {
  const width = [...label].reduce(
    (sum, c) => sum + (/[⺀-￯]/.test(c) ? 2 : 1),
    0,
  )
  return width <= 2 ? 1 : width <= 14 ? 2 : 3
}

/**
 * Splits an ordered node list into one row per place. Rows appear in the order
 * their first node does, so a list sorted by latency puts the fastest place on
 * top. Nested groups and names without a place follow.
 */
export const toSections = (
  members: readonly ResolvedMemberOccurrence[],
): BoardSection[] => {
  const places = new Map<
    string,
    { zh: string; en: string; nodes: [ResolvedMemberOccurrence, string][] }
  >()
  const groups: BoardCell[] = []
  const others: BoardCell[] = []
  for (const occurrence of members) {
    const { name } = occurrence.member.ref
    if (occurrence.member.kind === 'group') {
      const label = stripLeadingEmoji(name)
      groups.push({ ...occurrence, label, span: spanOf(label) })
      continue
    }
    const { region, label } = placeNode(name)
    if (!region) {
      others.push({ ...occurrence, label, span: spanOf(label) })
      continue
    }
    const known = places.get(region.id)
    if (known) known.nodes.push([occurrence, name])
    else
      places.set(region.id, {
        zh: region.zh,
        en: region.en,
        nodes: [[occurrence, name]],
      })
  }

  const sections: BoardSection[] = [...places].map(
    ([id, { zh, en, nodes }]) => {
      const placed = nodes.map(([occurrence, name]) => ({
        occurrence,
        ...placeNode(name),
      }))
      // A row of 首尔 nodes is called 首尔; mixed with 韩国 ones, the city moves
      // into the cell and the row takes the country's name.
      const shared = placed[0].place
      const sameCity = placed.every(({ place }) => place === shared)
      return {
        key: id,
        kind: 'region',
        title:
          sameCity && shared !== zh ? { zh: shared, en: shared } : { zh, en },
        cells: placed.map(({ occurrence, place, label: rest }) => {
          const label =
            sameCity || place === zh ? rest : `${place} ${rest}`.trim()
          return { ...occurrence, label, span: spanOf(label) }
        }),
      }
    },
  )
  if (groups.length)
    sections.push({
      key: 'groups',
      kind: 'groups',
      title: { zh: '代理组', en: 'Groups' },
      cells: groups,
    })
  if (others.length)
    sections.push({
      key: 'other',
      kind: 'other',
      title: { zh: '其他', en: 'Other' },
      cells: others,
    })
  return sections
}
