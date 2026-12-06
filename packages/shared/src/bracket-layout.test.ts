import { describe, expect, it } from "vitest";
import {
  computeBracketTreeLayout,
  formatFixtureBracketName,
  getBracketDisplayName,
  getBracketMatchMarginTop,
  getMatchGameLabel,
  getRoundFullLabel,
  getRoundShortLabel,
  groupBracketsByEvent,
  groupBracketsForDisplay,
  organizeBoutsByRound,
} from "./bracket-layout";

describe("getRoundShortLabel", () => {
  it("labels final rounds with standard abbreviations", () => {
    expect(getRoundShortLabel(4, 4, 1)).toBe("F");
    expect(getRoundShortLabel(3, 4, 2)).toBe("SF");
    expect(getRoundShortLabel(2, 4, 4)).toBe("QF");
    expect(getRoundShortLabel(1, 4, 8)).toBe("R16");
  });
});

describe("organizeBoutsByRound", () => {
  it("groups bouts into ordered round columns", () => {
    const bouts = [
      { id: "1", round_number: 1, bout_order: 2 },
      { id: "2", round_number: 1, bout_order: 1 },
      { id: "3", round_number: 2, bout_order: 3 },
    ];

    const { maxRound, rounds } = organizeBoutsByRound(bouts);

    expect(maxRound).toBe(2);
    expect(rounds).toHaveLength(2);
    expect(rounds[0].label).toBe("R1");
    expect(rounds[0].bouts.map((b) => b.id)).toEqual(["2", "1"]);
    expect(rounds[1].label).toBe("F");
    expect(rounds[1].bouts.map((b) => b.id)).toEqual(["3"]);
  });
});

describe("getMatchGameLabel", () => {
  it("formats round label with global bout order", () => {
    expect(getMatchGameLabel("SF", 3)).toBe("SF · Game 3");
    expect(getMatchGameLabel("QF", 5)).toBe("QF · Game 5");
  });
});

describe("getBracketMatchMarginTop", () => {
  it("centers later-round matches between earlier-round pairs", () => {
    expect(getBracketMatchMarginTop(1, 0)).toBe(0);
    expect(getBracketMatchMarginTop(1, 1)).toBe(52);
    expect(getBracketMatchMarginTop(2, 0)).toBe(26);
  });
});

describe("groupBracketsForDisplay", () => {
  it("groups brackets by category, gender, and weight class", () => {
    const groups = groupBracketsForDisplay([
      {
        id: "a",
        name: "Youth 52",
        format: "progressive_knockout",
        status: "published",
        scheduled_date: null,
        created_at: "2026-01-01",
        event_id: "event-1",
        gender: "male",
        age_category_id: "1",
        weight_class_id: "1",
        age_category: { name: "Youth" },
        weight_class: { name: "52 kg", gender: "male" },
      },
      {
        id: "b",
        name: "Youth 57",
        format: "progressive_knockout",
        status: "published",
        scheduled_date: null,
        created_at: "2026-01-01",
        event_id: "event-1",
        gender: "male",
        age_category_id: "1",
        weight_class_id: "2",
        age_category: { name: "Youth" },
        weight_class: { name: "57 kg", gender: "male" },
      },
      {
        id: "c",
        name: "Elite 60",
        format: "progressive_knockout",
        status: "published",
        scheduled_date: null,
        created_at: "2026-01-01",
        event_id: "event-1",
        gender: "male",
        age_category_id: "2",
        weight_class_id: "3",
        age_category: { name: "Elite" },
        weight_class: { name: "60 kg", gender: "male" },
      },
    ]);

    expect(groups).toHaveLength(3);
    expect(groups[0].title).toBe("Elite");
    expect(groups[1].title).toBe("Youth");
    expect(groups[1].brackets).toHaveLength(1);
  });
});

describe("groupBracketsByEvent", () => {
  it("groups brackets by event with nested category sections", () => {
    const groups = groupBracketsByEvent([
      {
        id: "a",
        name: "Youth 52",
        format: "progressive_knockout",
        status: "published",
        scheduled_date: null,
        created_at: "2026-01-01",
        event_id: "event-a",
        gender: "male",
        age_category_id: "1",
        weight_class_id: "1",
        age_category: { name: "Youth" },
        weight_class: { name: "52 kg", gender: "male" },
        event: {
          id: "event-a",
          name: "Spring Open",
          date: "2026-03-01",
          status: "published",
        },
      },
      {
        id: "b",
        name: "Elite 60",
        format: "progressive_knockout",
        status: "published",
        scheduled_date: null,
        created_at: "2026-01-01",
        event_id: "event-b",
        gender: "male",
        age_category_id: "2",
        weight_class_id: "3",
        age_category: { name: "Elite" },
        weight_class: { name: "60 kg", gender: "male" },
        event: {
          id: "event-b",
          name: "Winter Classic",
          date: "2026-01-15",
          status: "draft",
        },
      },
    ]);

    expect(groups).toHaveLength(2);
    expect(groups[0].title).toBe("Spring Open");
    expect(groups[0].sections).toHaveLength(1);
    expect(groups[1].title).toBe("Winter Classic");
  });
});

describe("formatFixtureBracketName", () => {
  it("appends birth years when both are present", () => {
    expect(
      formatFixtureBracketName({
        categoryName: "Cub 1",
        gender: "male",
        weightClassName: "16-18 kg",
        birthYearFrom: 2021,
        birthYearTo: 2020,
      })
    ).toBe("Cub 1 male 16-18 kg (2020/2021)");
  });

  it("falls back to stored name when category metadata is missing", () => {
    expect(
      getBracketDisplayName({
        id: "1",
        name: "Cub 1 male 16-18 kg",
        format: "progressive_knockout",
        status: "published",
        scheduled_date: null,
        created_at: "2026-01-01",
        event_id: "event-1",
        gender: null,
        age_category_id: null,
        weight_class_id: null,
      })
    ).toBe("Cub 1 male 16-18 kg");
  });
});

describe("computeBracketTreeLayout", () => {
  const bout = (
    id: string,
    round_number: number,
    bout_order: number,
    a: string | null = null,
    b: string | null = null
  ) => ({ id, round_number, bout_order, source_bout_a_id: a, source_bout_b_id: b });

  it("centres each later-round slot on the bout that feeds it", () => {
    const bouts = [
      bout("q1", 1, 1),
      bout("q2", 1, 2),
      bout("q3", 1, 3),
      bout("q4", 1, 4),
      bout("s1", 2, 5, "q1", "q2"),
      bout("s2", 2, 6, "q3", "q4"),
      bout("f", 3, 7, "s1", "s2"),
    ];
    const layout = computeBracketTreeLayout(bouts);
    const at = (id: string) => layout.bouts.find((b) => b.boutId === id)!;

    expect(at("s1").slotA.centerY).toBe(at("q1").centerY);
    expect(at("s1").slotB.centerY).toBe(at("q2").centerY);
    expect(at("f").slotA.centerY).toBe(at("s1").centerY);
    expect(at("f").slotB.centerY).toBe(at("s2").centerY);
    expect(layout.champion?.centerY).toBe(at("f").centerY);
    expect(layout.columns.map((c) => c.label)).toEqual([
      "Quarter-final",
      "Semi-final",
      "Final",
      "Winner",
    ]);
    // 3 bouts per pair x 4 lines per feeding bout (6 non-final + final→winner)
    expect(layout.lines).toHaveLength(7 * 4);
  });

  it("gives bye entries in later rounds their own non-overlapping row", () => {
    // 5 fighters: one prelim, two semis (one fed by prelim + a bye fighter), final
    const bouts = [
      bout("r1", 1, 1),
      bout("s1", 2, 2),
      bout("s2", 2, 3, "r1", null),
      bout("f", 3, 4, "s1", "s2"),
    ];
    const layout = computeBracketTreeLayout(bouts);
    const { boxHeight } = layout.dims;
    const column2 = layout.bouts
      .filter((b) => b.column === 1)
      .flatMap((b) => [b.slotA.centerY, b.slotB.centerY])
      .sort((x, y) => x - y);

    for (let i = 1; i < column2.length; i++) {
      expect(column2[i] - column2[i - 1]).toBeGreaterThanOrEqual(boxHeight);
    }
    const s2 = layout.bouts.find((b) => b.boutId === "s2")!;
    const r1 = layout.bouts.find((b) => b.boutId === "r1")!;
    expect(s2.slotA.centerY).toBe(r1.centerY);
  });

  it("names columns by distance from the final", () => {
    expect([1, 2, 3, 4, 5].map((r) => getRoundFullLabel(r, 5))).toEqual([
      "Round of 32",
      "Round of 16",
      "Quarter-final",
      "Semi-final",
      "Final",
    ]);
  });

  it("omits the winner column when there is no single final", () => {
    const layout = computeBracketTreeLayout([bout("a", 1, 1), bout("b", 1, 2)]);
    expect(layout.champion).toBeNull();
    expect(layout.lines).toHaveLength(0);
    expect(layout.columns).toHaveLength(1);
  });
});
