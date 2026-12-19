import { splitByMidnight, type DaySegment } from "@/stats/stat-time"
import type { Stat } from "@/stats/use-stats"

export type PlacedSegment = DaySegment & {
  stat: Stat
  /** Zero-based column inside the overlap cluster. */
  column: number
  /** Number of columns in the overlap cluster. */
  columns: number
}

type RawSegment = DaySegment & { stat: Stat }

function placeDay(segments: RawSegment[]): PlacedSegment[] {
  const sorted = segments.toSorted(
    (a, b) => a.startMinute - b.startMinute || b.endMinute - a.endMinute
  )
  const placed: PlacedSegment[] = []
  let cluster: PlacedSegment[] = []
  let clusterEnd = 0
  let columnEnds: number[] = []

  function closeCluster() {
    for (const segment of cluster) {
      segment.columns = columnEnds.length
    }
    placed.push(...cluster)
    cluster = []
    columnEnds = []
  }

  for (const segment of sorted) {
    if (cluster.length > 0 && segment.startMinute >= clusterEnd) {
      closeCluster()
    }

    let column = columnEnds.findIndex((end) => end <= segment.startMinute)
    if (column === -1) {
      column = columnEnds.length
      columnEnds.push(segment.endMinute)
    } else {
      columnEnds[column] = segment.endMinute
    }

    cluster.push({ ...segment, column, columns: 1 })
    clusterEnd = cluster.length === 1 ? segment.endMinute : Math.max(clusterEnd, segment.endMinute)
  }

  closeCluster()
  return placed
}

/**
 * Splits events at midnight and lays them out per day. Events that overlap in time are put into
 * side-by-side columns (clusters of transitively overlapping events share one width).
 */
export function layoutDays(stats: Stat[], days: string[]): Map<string, PlacedSegment[]> {
  const byDay = new Map<string, RawSegment[]>(days.map((day) => [day, []]))

  for (const stat of stats) {
    for (const segment of splitByMidnight(stat.startAt!, stat.durationMinutes!)) {
      byDay.get(segment.date)?.push({ ...segment, stat })
    }
  }

  return new Map(days.map((day) => [day, placeDay(byDay.get(day)!)]))
}
