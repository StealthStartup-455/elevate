import { describe, expect, it } from "vitest";
import { pickUsername, usernameBase } from "./username";

describe("usernameBase", () => {
  it("is first.last in lowercase", () => {
    expect(usernameBase("Riley", "Haverford")).toBe("riley.haverford");
  });

  it("removes accents and punctuation so it can be typed on any keyboard", () => {
    expect(usernameBase("Zoë", "Lefèvre")).toBe("zoe.lefevre");
    expect(usernameBase("Siobhan", "O'Brien")).toBe("siobhan.obrien");
    expect(usernameBase("Mary Jane", "Smith-Jones")).toBe("maryjane.smithjones");
    expect(usernameBase("Søren", "Łukasz")).toBe("soren.lukasz");
    expect(usernameBase("Jürgen", "Weiß")).toBe("jurgen.weiss");
  });

  it("copes with a name that has no usable letters", () => {
    expect(usernameBase("李", "雷")).toBe("climber");
    expect(usernameBase("Cher", "")).toBe("cher");
  });
});

describe("pickUsername", () => {
  it("uses the plain name when nobody has it", () => {
    expect(pickUsername("Riley", "Haverford", ["sam.lee", null])).toBe("riley.haverford");
  });

  it("adds a number when someone has it, the next free one", () => {
    expect(pickUsername("Riley", "Haverford", ["riley.haverford"])).toBe("riley.haverford2");
    expect(pickUsername("Riley", "Haverford", ["riley.haverford", "riley.haverford2"])).toBe("riley.haverford3");
  });

  it("treats a clash in any case as a clash", () => {
    expect(pickUsername("Riley", "Haverford", ["Riley.Haverford"])).toBe("riley.haverford2");
  });

  it("skips a numbered name that is already someone's", () => {
    expect(pickUsername("Sam", "Lee", ["sam.lee", "sam.lee2"])).toBe("sam.lee3");
  });
});
