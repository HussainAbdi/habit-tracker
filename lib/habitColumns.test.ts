import { columnLetter } from "./habitColumns";

it.each([
  [0, "A"], [25, "Z"], [26, "AA"], [27, "AB"], [51, "AZ"], [52, "BA"], [701, "ZZ"], [702, "AAA"],
])("column index %i is %s", (index, letter) => {
  expect(columnLetter(index)).toBe(letter);
});
