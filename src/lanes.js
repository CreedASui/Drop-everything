// The five lanes, in the order and colors guitar players know.
export const COLORS = ['#22e058', '#ff2038', '#ffdc1f', '#2b98ff', '#ff8a14'];
// Very bright light washes colors out, so glowing things start from a deeper version.
export const BRIGHT = ['#10d942', '#ff0f26', '#ffe200', '#1c7dff', '#ff5a00'];
export const NAMES = ['green', 'red', 'yellow', 'blue', 'orange'];
export const LANES = 5;
export const WIDE = 1.74;                                     // width of one lane, in road units
export const laneX = lane => (lane - (LANES - 1) / 2) * WIDE;   // middle of a lane, sideways
