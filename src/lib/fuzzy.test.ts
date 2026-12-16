import { describe, expect, it } from "vitest";
import { fuzzyScore } from "./fuzzy";

const name = "Geoff Newman 250-555-0142";

describe("fuzzyScore", () => {
  it("matches a substring", () => {
    expect(fuzzyScore(name, "newman")).toBeGreaterThan(0);
  });

  it("matches a typo of four letters or more", () => {
    expect(fuzzyScore(name, "newmn")).toBeGreaterThan(0);
    expect(fuzzyScore("Jamie Chen", "jamei")).toBeGreaterThan(0);
  });

  it("matches letters in order across words", () => {
    expect(fuzzyScore("Jamie Chen", "jmch")).toBeGreaterThan(0);
  });

  it("matches words in any order", () => {
    expect(fuzzyScore("Jamie Chen", "chen jam")).toBeGreaterThan(0);
  });

  it("matches part of a phone number", () => {
    expect(fuzzyScore(name, "0142")).toBeGreaterThan(0);
  });

  it("ignores accents and case", () => {
    expect(fuzzyScore("Zoë Côté", "zoe cote")).toBeGreaterThan(0);
  });

  it("returns 0 when any word doesn't match", () => {
    expect(fuzzyScore(name, "newman smith")).toBe(0);
  });

  it("ranks an exact substring above a typo", () => {
    expect(fuzzyScore(name, "newman")).toBeGreaterThan(fuzzyScore(name, "newmn"));
  });

  it("matches a name that sounds the same (jeff finds Geoff)", () => {
    expect(fuzzyScore("Geoff Tremblay", "jeff")).toBeGreaterThan(0);
    expect(fuzzyScore("Jeff Wendellson", "geoff")).toBeGreaterThan(0);
    expect(fuzzyScore("Katherine Smyth", "kathryn smith")).toBeGreaterThan(0);
  });

  it("matches the start of a name that sounds the same while typing", () => {
    expect(fuzzyScore("Geoff Tremblay", "jef")).toBeGreaterThan(0);
  });

  it("matches common nicknames both ways (bob finds Robert)", () => {
    expect(fuzzyScore("Robert Lee", "bob")).toBeGreaterThan(0);
    expect(fuzzyScore("Bobby Lee", "robert")).toBeGreaterThan(0);
    expect(fuzzyScore("Katherine Smyth", "kate")).toBeGreaterThan(0);
    expect(fuzzyScore("Elizabeth Park", "liz park")).toBeGreaterThan(0);
  });

  it("still needs every word to match, and names that sound different don't", () => {
    expect(fuzzyScore("Geoff Tremblay", "jeff smith")).toBe(0);
    expect(fuzzyScore("Robert Lee", "mark")).toBe(0);
    expect(fuzzyScore("Jamie Chen", "bob")).toBe(0);
  });

  it("ranks the exact spelling above a sound-alike or nickname", () => {
    expect(fuzzyScore("Jeff Wendellson", "jeff")).toBeGreaterThan(fuzzyScore("Geoff Tremblay", "jeff"));
    expect(fuzzyScore("Bob Lee", "bob")).toBeGreaterThan(fuzzyScore("Robert Lee", "bob"));
  });
});
