import { add, button } from "./overlay";

/** Return a button builder for one setting on an open sheet. */
export function choiceRow<T extends string | number>(
  parent: HTMLElement,
  refresh: () => void,
  selected: () => T,
  apply: (value: T) => void,
) {
  const row = add(parent, "div", "", "row");
  return (value: T, text: string) => {
    function choose() {
      apply(value);
      refresh();
    }
    button(row, text, choose, selected() === value ? "solid" : "");
  };
}
