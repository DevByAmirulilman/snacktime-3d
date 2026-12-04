# SnackTime 3D viewer

React Three Fiber viewer for the SnackTime vending machine, matching the realistic Blender
version (Documents\SnackTime\snacktime_vending_machine.blend).

    npm install
    npm run dev      # local dev server, opens on http://localhost:5173
    npm run build    # static build in dist/

## Buying from the touchscreen
Tap a slot on the screen to add it to the cart (tap a cart line to remove one), then CHECK OUT.
Each item vends in turn: its coil turns, the snack drops, and it lands in the pickup tray at the bottom.
Click the tray's push flap (or Done on the screen) to collect. Opening the shelves restocks every slot.
Open the page with `?debug` to drive it from the console: `vend.getState().tapSlot('C3')`.

## Showcase film
Open the page with `?film`: the window shows a full-screen, script-driven 40 s showcase. Each frame is drawn on demand
with `window.__film.step(i)` (30 fps), so it can be captured frame by frame. Shots, captions and timings are at the top of
`src/Film.jsx`.

## Files
- src/catalog.js    products, prices (RM) and the A1-F5 slot layout  <- edit this to change stock
- src/store.js      cart, stock and the buy -> dispense -> collect flow
- src/ScreenUI.jsx  the touchscreen, drawn on a canvas; tap positions are pixels on snacktime_screen.jpg
- src/App.jsx       page, camera views, lighting, post-processing (ambient occlusion + glow)
- src/Machine.jsx   cabinet, window, door, touchscreen, casters (shapes cut with three-bvh-csg)
- src/Snacks.jsx    chip bags, bars, biscuits, cans, bottles, cup noodles (instanced)
- src/Spirals.jsx   wire spiral coils, drive motors, price tags
- src/Room.jsx      concrete floor, painted wall, skirting
- src/Logos.jsx     Jebat Studio neon sign (left wall) and white logo box (on top), from public/logo/*.svg
- src/Film.jsx      the showcase film timeline
- src/textures.js   procedural textures (orange peel, foil crinkle, concrete, wall)
- public/snacktime_screen.jpg   the touchscreen UI

All dimensions are in metres and match the Blender model (Blender is Z-up, three.js is Y-up;
`src/coords.js` converts).
