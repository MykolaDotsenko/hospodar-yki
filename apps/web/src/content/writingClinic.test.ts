/** Writing clinic bank as the learner meets it: Ukrainian names for every issue kind, three YKI kinds of text. */
import { describe, expect, it } from "vitest";
import { CLINIC_TASK_KINDS, clinicTaskKind } from "@hospodar/domain";
import data from "../../../../learning/exercises/b1/high-yield/writing-repair-clinic.json";
import { clinicItems, FOCUS_UK } from "./writingClinic.ts";

describe("writing clinic content", () => {
  it("every issue kind used in the bank has a Ukrainian name: a learner never reads an internal key such as «task_fulfilment» or «rektio»", () => {
    const used = new Set((data as unknown as { items: { issues: { focus: string }[] }[] }).items.flatMap(i => i.issues.map(q => q.focus)));
    expect(used.size).toBeGreaterThan(5);
    for (const f of used) { expect(FOCUS_UK[f], f).toBeTruthy(); expect(FOCUS_UK[f]).toMatch(/^[а-яіїєґ' ]+$/); }
  });
  it("the learner's list has every one of the three YKI kinds of text, and no task falls outside them", () => {
    for (const k of CLINIC_TASK_KINDS) expect(clinicItems.filter(i => clinicTaskKind(i) === k).length, k).toBeGreaterThanOrEqual(9);
    expect(clinicItems.filter(i => clinicTaskKind(i) === null)).toEqual([]);
  });
});
