import { create } from 'zustand'
import { ALL_SLOTS, ITEMS_PER_SLOT, PRODUCTS, productAt } from './catalog.js'

const full = () => Object.fromEntries(ALL_SLOTS.map((c) => [c, ITEMS_PER_SLOT]))
let toastTimer, collectTimer

// The machine's state: stock per slot, the cart, and the buying flow
// browse -> (checkout) -> vending (one item at a time) -> collect -> (collected) -> browse
export const useVend = create((set, get) => ({
  stock: full(),
  cart: {},                 // { C3: 2 }
  phase: 'browse',
  queue: [],                // slot codes still to vend
  vend: null,               // { code, id } item being vended right now
  delivered: [],            // slot codes waiting in the pickup tray
  toast: null,
  film: false,              // showcase film: no real-time timers
  vendCount: 0,

  cartCount: () => Object.values(get().cart).reduce((a, b) => a + b, 0),
  cartTotal: () => Object.entries(get().cart).reduce((t, [c, q]) => t + PRODUCTS[productAt(c)].price * q, 0),

  say(text) {
    clearTimeout(toastTimer)
    set({ toast: text })
    toastTimer = setTimeout(() => set({ toast: null }), 1800)
  },
  tapSlot(code) {
    const { phase, stock, cart } = get()
    if (phase !== 'browse') return
    if (stock[code] === 0) return get().say(`${code} is sold out`)
    if ((cart[code] || 0) >= stock[code]) return get().say(`Only ${stock[code]} left in ${code}`)
    set({ cart: { ...cart, [code]: (cart[code] || 0) + 1 } })
  },
  removeOne(code) {
    const { cart, phase } = get()
    if (phase !== 'browse' || !cart[code]) return
    const next = { ...cart, [code]: cart[code] - 1 }
    if (!next[code]) delete next[code]
    set({ cart: next })
  },
  checkout() {
    const { cart, phase } = get()
    if (phase !== 'browse') return
    const queue = Object.entries(cart).flatMap(([c, q]) => Array(q).fill(c))
    if (!queue.length) return get().say('Tap a slot to add a snack')
    const id = get().vendCount + 1
    set({ phase: 'vending', queue: queue.slice(1), vend: { code: queue[0], id, index: 1, of: queue.length }, delivered: [], vendCount: id })
  },
  // called by the 3D scene when the item has dropped
  vendDone() {
    const { vend, queue, stock, delivered } = get()
    if (!vend) return
    const s = { ...stock, [vend.code]: stock[vend.code] - 1 }
    const d = [...delivered, vend.code]
    if (queue.length) {
      const id = get().vendCount + 1
      set({ stock: s, delivered: d, queue: queue.slice(1), vend: { code: queue[0], id, index: vend.index + 1, of: vend.of }, vendCount: id })
    } else {
      set({ stock: s, delivered: d, queue: [], vend: null, phase: 'collect', cart: {} })
      clearTimeout(collectTimer)
      if (!get().film) collectTimer = setTimeout(() => get().collect(), 20000)   // auto-collect after 20 s
    }
  },
  collect() {
    if (get().phase !== 'collect') return
    clearTimeout(collectTimer)
    set({ phase: 'browse', delivered: [] })
  },
  restock() {
    if (get().phase === 'browse') set({ stock: full(), cart: {} })
  },
}))
