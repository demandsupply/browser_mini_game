/** Parser and validator for the GDD 8.0 tile maps (` ```mappa ` blocks). */

/** Every character allowed in a map (GDD 8.0 legend). */
export const MAP_LEGEND = '.#=?-xoPBCFNDLkGUAKSZbaRVE_<>' as const;

/** Characters that are solid in the default configuration (levels override the dynamic ones). */
export const DEFAULT_SOLID_CHARS = '#=?xLG_';
/** Characters that are solid only from above. */
export const ONE_WAY_CHARS = '-';

export interface Cell {
  readonly col: number;
  readonly row: number;
}

export interface TileMap {
  readonly cols: number;
  readonly rows: number;
  readonly lines: readonly string[];
  /** Character at (col, row); `.` when outside the map. */
  at(col: number, row: number): string;
  /** All cells containing the given character, in row-major order. */
  find(ch: string): Cell[];
}

export class MapError extends Error {}

export function parseMap(lines: readonly string[]): TileMap {
  if (lines.length === 0) throw new MapError('empty map');
  const cols = lines[0]?.length ?? 0;
  if (cols === 0) throw new MapError('empty row 0');
  lines.forEach((line, row) => {
    if (line.length !== cols) {
      throw new MapError(`row ${row} has width ${line.length}, expected ${cols}`);
    }
    for (let col = 0; col < line.length; col++) {
      const ch = line.charAt(col);
      if (!MAP_LEGEND.includes(ch)) {
        throw new MapError(`invalid character '${ch}' at row ${row}, col ${col}`);
      }
    }
  });
  const copy = [...lines];
  return {
    cols,
    rows: copy.length,
    lines: copy,
    at: (col, row) => copy[row]?.[col] ?? '.',
    find(ch) {
      const out: Cell[] = [];
      copy.forEach((line, row) => {
        for (let col = 0; col < line.length; col++) if (line.charAt(col) === ch) out.push({ col, row });
      });
      return out;
    },
  };
}
