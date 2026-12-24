import type { Campus } from "./destinations";

// The outlines are miniature illustrations, independent of the 3D models.
const scenes: Record<Campus, string> = {
  siming: `<path fill="#dcebe0" d="M2 35V21h14v14m32 0V21h14v14"/>
    <path fill="#d69069" d="m1 21 8-5 8 5m30 0 8-5 8 5M14 15Q30 10 32 3q2 7 18 12Z"/>
    <path d="M20 15v20m24-20v20M28 35v-7q4-6 8 0v7M17 35V21h30v14M21 25h4m14 0h4M6 26h5m42 0h5M2 35h60M10 40h14m7 0h21"/> `,
  xiangan: `<path fill="#f3dec5" d="M5 32V16h54v16M18 16V9h28v7"/>
    <path d="M3 16h58M15 9h34m-26 7V9m18 7V9M11 20v9m5-9v9m5-9v9m22-9v9m5-9v9m5-9v9M27 19h10v13H27zM5 32h54M1 40q31-12 62 0M15 40q17-7 34 0"/> `,
  zhangzhou: `<path fill="#ecdcc3" d="m7 11 12 5-4 19h-4Zm38 5 12-5-4 24h-4Z"/>
    <path fill="#d6946c" d="M3 7q15 6 29 2 14 4 29-2l-5 6H8z"/>
    <path d="M3 35h58M18 21h28m-26 4h24M8 40h18m10 0h20M32 8V4"/> `,
  malaysia: `<path fill="#f0dfc8" d="M5 33V18h54v15ZM21 18v-5h22v5"/>
    <path fill="#cd7957" d="M1 18q10-3 14-7l8 7m18 0 8-7q4 4 14 7M16 13Q28 9 32 4q4 5 16 9Z"/>
    <path d="M20 33V18h24v15m-17 0v-6a5 5 0 0 1 10 0v6M10 22v7m5-7v7m34-7v7m5-7v7M3 33h58M6 39q6-3 12 0t12 0m4 0q6-3 12 0t12 0"/> `,
};

export function illustrate(choices: Element) {
  for (const row of choices.querySelectorAll<HTMLElement>("[data-campus]")) {
    row.insertAdjacentHTML(
      "afterbegin",
      `<svg class="xmu-landmark" aria-hidden="true" viewBox="0 0 64 44">${scenes[row.dataset.campus as Campus]}</svg>`,
    );
  }
}
