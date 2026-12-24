// Pin policy and deal series together. A cached play from an older
// revision or another board series must never enter a comparison.
export const expert = 'c31a0420a6390837c257975767eaf728171e3ef4'
export const ustad = 'a8c7d092103659f76249e0f2b2e945cb50dfa3b0'
export const prefixFor = (sanad) => (sanad ? 'sanad-v1/' : 'ustad-v1/')
export function traceFile(mode, level, prefix) {
  const revision = level.startsWith('ustad') ? ustad : expert
  return `artifacts/ustad/base/${revision}-${prefix.slice(0, -1)}-${level}-${mode}.json`
}
