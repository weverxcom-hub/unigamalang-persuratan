import {
  LETTER_TYPES_2027,
  RETIRED_LETTER_TYPE_CODES,
  RETIRED_UNIT_CODES,
  UNITS_2027,
  unitTemplate,
  type CatalogEntry,
  type UnitCatalogEntry,
} from "./catalog";

/** A Unit or LetterType row as it exists today. `formatTemplate` is units only. */
export interface ExistingRow {
  id: string;
  code: string;
  name: string;
  deletedAt: Date | null;
  formatTemplate?: string;
}

export interface PlanStep {
  action: "create" | "update" | "unchanged";
  /** Code after the step. */
  code: string;
  /** Name after the step. */
  name: string;
  /** Template after the step (units only). */
  formatTemplate?: string;
  /** Existing row, for update and unchanged. */
  id?: string;
  /** Existing code, when the step renames it. */
  fromCode?: string;
  reactivate?: boolean;
}

interface Untouched {
  id: string;
  code: string;
  name: string;
}

/** An active row the rule deactivates. `newCode` frees a code a catalog entry needs. */
export interface RetireStep extends Untouched {
  newCode?: string;
}

export interface ApplyPlan {
  template: string;
  units: PlanStep[];
  letterTypes: PlanStep[];
  /** Run before the steps above. */
  retiredUnits: RetireStep[];
  retiredLetterTypes: RetireStep[];
  /** Active rows the catalog does not know. Never modified. */
  untouchedUnits: Untouched[];
  untouchedLetterTypes: Untouched[];
}

const RETIRED_SUFFIX = "-LAMA";

/**
 * Diff the catalog against existing rows. `templateFor` is passed for units
 * and omitted for letter types, which have no template to compare.
 *
 * A row already carrying the target code wins over a row carrying an alias,
 * so a half-migrated database never gets two rows renamed onto one code.
 * Aliases are tried in the order the catalog lists them.
 */
function planRows<E extends CatalogEntry>(
  catalog: E[],
  existing: ExistingRow[],
  retiredCodes: string[],
  templateFor?: (entry: E) => string
): { steps: PlanStep[]; retired: RetireStep[]; untouched: Untouched[] } {
  const claimed = new Set<string>();
  const exactMatches = new Map<string, ExistingRow>();
  const blockers = new Map<string, ExistingRow>();
  for (const entry of catalog) {
    const row = existing.find((r) => r.code === entry.code);
    if (!row) continue;
    if (entry.nameMustMatch && !entry.nameMustMatch.test(row.name)) {
      // Same code, different meaning: never this entry. It is either claimed
      // through another entry's alias or moved out of the way below.
      blockers.set(entry.code, row);
      continue;
    }
    exactMatches.set(entry.code, row);
    claimed.add(row.id);
  }

  const steps = catalog.map((entry): PlanStep => {
    const template = templateFor?.(entry);
    const withTemplate = template === undefined ? {} : { formatTemplate: template };
    const exact = exactMatches.get(entry.code);
    if (exact) {
      const upToDate = !exact.deletedAt && (template === undefined || exact.formatTemplate === template);
      return {
        action: upToDate ? "unchanged" : "update",
        code: entry.code,
        name: exact.name,
        ...withTemplate,
        id: exact.id,
        ...(exact.deletedAt ? { reactivate: true } : {}),
      };
    }
    for (const alias of entry.aliases) {
      const viaAlias = existing.find((r) => !claimed.has(r.id) && r.code === alias);
      if (!viaAlias) continue;
      claimed.add(viaAlias.id);
      return {
        action: "update",
        code: entry.code,
        name: entry.name,
        ...withTemplate,
        id: viaAlias.id,
        fromCode: viaAlias.code,
        ...(viaAlias.deletedAt ? { reactivate: true } : {}),
      };
    }
    return { action: "create", code: entry.code, name: entry.name, ...withTemplate };
  });

  const retired: RetireStep[] = [];
  for (const [code, row] of blockers) {
    if (claimed.has(row.id)) continue;
    claimed.add(row.id);
    retired.push({ id: row.id, code: row.code, name: row.name, newCode: `${code}${RETIRED_SUFFIX}` });
  }
  for (const row of existing) {
    if (claimed.has(row.id) || row.deletedAt || !retiredCodes.includes(row.code)) continue;
    claimed.add(row.id);
    retired.push({ id: row.id, code: row.code, name: row.name });
  }

  const untouched = existing
    .filter((r) => !claimed.has(r.id) && !r.deletedAt)
    .map(({ id, code, name }) => ({ id, code, name }));

  return { steps, retired, untouched };
}

export function planApply(input: {
  units: ExistingRow[];
  letterTypes: ExistingRow[];
  template: string;
}): ApplyPlan {
  const units = planRows<UnitCatalogEntry>(UNITS_2027, input.units, RETIRED_UNIT_CODES, (entry) =>
    unitTemplate(input.template, entry.layout)
  );
  const letterTypes = planRows(LETTER_TYPES_2027, input.letterTypes, RETIRED_LETTER_TYPE_CODES);
  return {
    template: input.template,
    units: units.steps,
    letterTypes: letterTypes.steps,
    retiredUnits: units.retired,
    retiredLetterTypes: letterTypes.retired,
    untouchedUnits: units.untouched,
    untouchedLetterTypes: letterTypes.untouched,
  };
}
