import { describe, expect, it } from "vitest";
import { DEFAULT_SCIENCE_PARAMS, withParams } from "@/engine/science/params";
import { fieldValue, mergeFields, SETTING_FIELDS } from "./fields";

const form = (changes: Record<string, string>, params = DEFAULT_SCIENCE_PARAMS) => (path: string) =>
  changes[path] ?? fieldValue(params, SETTING_FIELDS.find((f) => f.path === path)!);

describe("réglages courants", () => {
  it("n'enregistre que les écarts au défaut, et garde les réglages avancés", () => {
    expect(mergeFields({}, form({})).override).toEqual({});
    const r = mergeFields({ predict: { riegelK: 1.08 } }, form({ "athlete.lthr": "172", "zones.easyCapPctMax": "76,5" }));
    expect(r).toEqual({ errors: [], override: { predict: { riegelK: 1.08 }, athlete: { lthr: 172 }, zones: { easyCapPctMax: 0.765 } } });
    expect(mergeFields(r.override, form({ "athlete.lthr": "", "zones.easyCapPctMax": "78" }, withParams(r.override))).override).toEqual({ predict: { riegelK: 1.08 } });
  });
  it("refuse une valeur hors bornes ou vide", () => {
    expect(mergeFields({}, form({ "athlete.hrMax": "19" })).errors).toHaveLength(1);
    expect(mergeFields({}, form({ "athlete.hrMax": "" })).errors).toHaveLength(1);
  });
});
