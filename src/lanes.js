// The five lanes, in the order and colors guitar players know.
export const COLORS = ['#22e058', '#ff2038', '#ffdc1f', '#2b98ff', '#ff8a14'];
// Very bright light washes colors out, so glowing things start from a deeper version.
export const BRIGHT = ['#10d942', '#ff0f26', '#ffe200', '#1c7dff', '#ff5a00'];
export const NAMES = ['green', 'red', 'yellow', 'blue', 'orange'];
export const LANES = 5;                                       // the most lanes there can be
export const ROAD = 8.7;                                      // how wide all lanes are together, in road units
export let ROWS = LANES;                                      // the lanes in use: Easy and Normal have four, which are wider
export function setRows(n) { ROWS = n; }
export const laneX = lane => (lane - (ROWS - 1) / 2) * ROAD / ROWS;   // middle of a lane, sideways
