// ---- Products and prices ----
// Packet photos live in public/products. aspect = width / height of the cropped photo.
// type: 'bag' (puffed packet), 'tube' (Pringles-style can), 'box' (cardboard box); side = colour of unprinted sides
// price in RM: placeholder prices, change them to yours.
export const PRODUCTS = {
  laysclassic: { name: "Lay's Classic", short: "Lay's Classic", price: 4.0, file: 'laysclassic.jpg', aspect: 0.618, type: 'bag' },
  laysbbq: { name: "Lay's Barbeque", short: "Lay's BBQ", price: 4.0, file: 'laysbbq.jpg', aspect: 0.621, type: 'bag' },
  calbee: { name: "Jack 'n Jill Calbee Flamin' Chilli", short: 'Calbee Chilli', price: 3.5, file: 'calbee.jpg', aspect: 0.664, type: 'bag' },
  corntoz: { name: 'Corntoz Chilli Cheez', short: 'Corntoz', price: 2.0, file: 'corntoz.jpg', aspect: 0.637, type: 'bag' },
  chachos: { name: 'Twisties Chachos Cheesy Cheese', short: 'Chachos', price: 2.5, file: 'chachos.jpg', aspect: 0.657, type: 'bag' },
  cheezels: { name: 'Twisties Cheezels Cheezy Cheese', short: 'Cheezels', price: 2.5, file: 'cheezels.jpg', aspect: 0.613, type: 'bag' },
  twistiesbbq: { name: 'Twisties Kaboom! BBQ Curry', short: 'Twisties BBQ', price: 2.5, file: 'twistiesbbq.jpg', aspect: 0.744, type: 'bag' },
  munchys: { name: "Munchy's Choc Sandwich Crackers", short: "Munchy's Choc", price: 2.5, file: 'munchys.jpg', aspect: 0.616, type: 'bag' },
  superring: { name: 'Oriental Super Ring Cheese', short: 'Super Ring', price: 2.0, file: 'superring.jpg', aspect: 0.717, type: 'bag' },
  chipster: { name: 'Twisties Chipster Hot & Spicy', short: 'Chipster', price: 3.0, file: 'chipster.jpg', aspect: 0.789, type: 'bag' },
  misterpotato: { name: 'Mister Potato Paling Hot', short: 'Mister Potato', price: 3.0, file: 'misterpotato.jpg', aspect: 0.69, type: 'bag' },
  chipsahoy: { name: 'Chips Ahoy! Mini', short: 'Chips Ahoy!', price: 3.5, file: 'chipsahoy.jpg', aspect: 0.639, type: 'bag' },
  chipsmore: { name: 'Chips More! Mini Double Choc', short: 'Chips More!', price: 2.5, file: 'chipsmore.jpg', aspect: 0.713, type: 'bag' },
  pringles: { name: 'Pringles Original', short: 'Pringles', price: 5.5, file: 'pringles.jpg', aspect: 0.32, type: 'tube', side: '#d3172a' },
  cheezit: { name: 'Cheez-It', short: 'Cheez-It', price: 6.0, file: 'cheezit.jpg', aspect: 0.753, type: 'box', side: '#c8102e' },
}

// What stands in each slot. Rows A (top) to F (bottom), columns 1-5 left to right,
// so LAYOUT.A[0] is slot A1, the same codes as on the touchscreen.
export const LAYOUT = {
  A: ['laysclassic', 'laysclassic', 'laysbbq', 'laysbbq', 'pringles'],
  B: ['calbee', 'calbee', 'misterpotato', 'misterpotato', 'pringles'],
  C: ['chachos', 'chachos', 'cheezels', 'cheezels', 'twistiesbbq'],
  D: ['corntoz', 'corntoz', 'superring', 'superring', 'twistiesbbq'],
  E: ['chipster', 'chipster', 'chipsahoy', 'chipsahoy', 'cheezit'],
  F: ['munchys', 'munchys', 'chipsmore', 'chipsmore', 'cheezit'],
}

export const ITEMS_PER_SLOT = 3                                   // each coil holds three
export const productAt = (code) => LAYOUT[code[0]][+code.slice(1) - 1]
export const ALL_SLOTS = Object.keys(LAYOUT).flatMap((r) => LAYOUT[r].map((_, j) => `${r}${j + 1}`))
export const rm = (v) => `RM${v.toFixed(2)}`
