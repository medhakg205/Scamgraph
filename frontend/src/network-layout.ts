export function networkLayout(count: number) {
  if (count <= 3) {
    const positions = [
      [],
      [{ x: 240, y: 150 }],
      [{ x: 155, y: 150 }, { x: 325, y: 150 }],
      [{ x: 240, y: 78 }, { x: 150, y: 228 }, { x: 330, y: 228 }],
    ]
    return { width: 480, height: 300, positions: positions[count] }
  }
  const columns = Math.ceil(Math.sqrt(count))
  const rows = Math.ceil(count / columns)
  const width = Math.max(480, columns * 127 + 28)
  const height = Math.max(310, rows * 115 + 30)
  const positions = Array.from({ length: count }, (_, index) => {
    const row = Math.floor(index / columns)
    const size = Math.min(columns, count - row * columns)
    return {
      x: width / 2 + (index % columns - (size - 1) / 2) * 127,
      y: height / 2 + (row - (rows - 1) / 2) * 115,
    }
  })
  return { width, height, positions }
}
