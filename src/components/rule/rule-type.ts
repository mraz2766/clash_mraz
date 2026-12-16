import type { Rule } from 'tauri-plugin-mihomo-api'

export const ruleTypeName = (type: Rule['type']) =>
  typeof type === 'string' ? type : type.Unknown
