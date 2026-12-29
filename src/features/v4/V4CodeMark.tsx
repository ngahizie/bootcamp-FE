function hashCode(value: string): number {
  let hash = 2166136261
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index)
    hash = Math.imul(hash, 16777619)
  }
  return hash >>> 0
}

export function V4CodeMark({ value, className }: { value: string; className?: string }) {
  const seed = hashCode(value)
  const cells = Array.from({ length: 21 * 21 }, (_, index) => {
    const row = Math.floor(index / 21)
    const col = index % 21
    const finder = (row < 7 && col < 7) || (row < 7 && col > 13) || (row > 13 && col < 7)
    if (finder) {
      const localRow = row > 13 ? row - 14 : row
      const localCol = col > 13 ? col - 14 : col
      const edge = localRow === 0 || localRow === 6 || localCol === 0 || localCol === 6
      const core = localRow >= 2 && localRow <= 4 && localCol >= 2 && localCol <= 4
      return edge || core
    }
    return ((seed >> (index % 24)) + index * 17) % 3 !== 0
  })

  return (
    <svg viewBox="0 0 21 21" className={className ?? 'size-[4.6rem] shrink-0'} aria-hidden="true">
      {cells.map((on, index) =>
        on ? (
          <rect
            key={index}
            x={index % 21}
            y={Math.floor(index / 21)}
            width="1"
            height="1"
            fill="#1B241C"
          />
        ) : null,
      )}
    </svg>
  )
}
