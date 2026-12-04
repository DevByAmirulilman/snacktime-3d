// Blender is Z-up with the front facing -Y; three.js is Y-up with the front facing +Z.
export const P = (x, y, z) => [x, z, -y]

// ---- Shelf layout, shared by the cabinet, the snacks and the coils (Blender coordinates, metres) ----
// 6 rows x 5 columns = 30 slots, matching the A1-F5 grid on the touchscreen.
export const SHELF_COUNT = 6
export const COLS = 5
export const ROW_NAMES = 'ABCDEF'                        // row A is the top shelf
export const shelfZ = (i) => 0.7 + i * 0.19             // shelf i, 0 = bottom
export const shelfTop = (i) => shelfZ(i) + 0.006         // surface the products stand on
const XL = -0.63, XR = 0.19, COL_W = 0.14                // usable width inside the cabinet
export const colX = (j) => XL + COL_W / 2 + j * ((XR - XL - COL_W) / (COLS - 1))
export const rowOf = (shelf) => ROW_NAMES[SHELF_COUNT - 1 - shelf]
export const slotCode = (shelf, col) => `${rowOf(shelf)}${col + 1}`

// Vending: how long one coil turn takes (seconds), and the three item positions on a coil, front to back
export const VEND_TURN = 1.3
export const ITEM_ROWS = [-0.36, -0.2, -0.04]
