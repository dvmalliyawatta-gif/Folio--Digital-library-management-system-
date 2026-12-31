const { countOverdueDays } = require("../utils/overdueDays");

// Times are written in Sri Lanka time (+05:30).
const at = (value) => new Date(`${value}+05:30`);
const due = at("2026-12-01T10:00:00");

describe("countOverdueDays (BR-007)", () => {
  test.each([
    ["before the due date", "2026-11-30T12:00:00", 0],
    ["late on the due date", "2026-12-01T23:59:59", 0],
    ["just after midnight", "2026-12-02T00:00:00", 1],
    ["next morning, under 24 hours later", "2026-12-02T09:00:00", 1],
    ["five days later", "2026-12-06T15:00:00", 5],
  ])("%s", (_name, asOf, expected) => {
    expect(countOverdueDays(due, at(asOf))).toBe(expected);
  });

  test("rejects a missing due date", () => {
    expect(() => countOverdueDays(null, new Date())).toThrow(TypeError);
  });
});