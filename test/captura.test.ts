import { test } from "node:test";
import assert from "node:assert/strict";
import { consistent, marksFromText } from "../lib/capture";

test("lee la pantalla de Estadísticas en español", () => {
  const marks = marksFromText("1 milla 7:35 >\n5 km 25:25 >\n10 km 52:44\n15 km 1:20:05\n10 millas 1:30:10\nMedia maraton 1:58:48 >\n30 km 2:50:21\nMaraton 4:04:00 >");
  assert.deepEqual(marks, { "5": 1525, "10": 3164, "21": 7128, "42": 14640 });
});

test("lee la tabla en inglés", () => {
  assert.deepEqual(marksFromText("15K 1:20:05\n5K 25:25\nHalf-Marathon 1:58:48\nMarathon 4:04:00"), { "5": 1525, "21": 7128, "42": 14640 });
});

test("detecta lecturas incoherentes", () => {
  assert.equal(consistent({ "5": 3000, "10": 2000 }), false);
});
