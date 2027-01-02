interface LaneEvent {
  id: string;
  jenis: string;
  mulai: string;
  selesai: string;
}

export interface LanePosition {
  lane: number;
  lanes: number;
}

// Places events that share the same hours side by side, so a proposal never hides a saved block.
export function assignLanes(events: LaneEvent[]): Map<string, LanePosition> {
  const items = events
    .map((ev) => ({
      id: ev.id,
      isProposal: ev.jenis === "usulan",
      start: Date.parse(ev.mulai),
      end: Date.parse(ev.selesai),
    }))
    .sort((a, b) => a.start - b.start || a.end - b.end);

  const groups: Array<typeof items> = [];
  let groupEnd = Number.NEGATIVE_INFINITY;
  for (const item of items) {
    if (item.start >= groupEnd) groups.push([]);
    groups[groups.length - 1].push(item);
    groupEnd = Math.max(groupEnd, item.end);
  }

  const positions = new Map<string, LanePosition>();
  for (const group of groups) {
    const lanes: Array<typeof items> = [];
    const placed: Array<[string, number]> = [];
    const savedFirst = [...group].sort(
      (a, b) => Number(a.isProposal) - Number(b.isProposal) || a.start - b.start,
    );
    for (const item of savedFirst) {
      const free = lanes.findIndex((lane) =>
        lane.every((other) => item.end <= other.start || item.start >= other.end),
      );
      const lane = free === -1 ? lanes.length : free;
      (lanes[lane] ??= []).push(item);
      placed.push([item.id, lane]);
    }
    for (const [id, lane] of placed) positions.set(id, { lane, lanes: lanes.length });
  }
  return positions;
}
