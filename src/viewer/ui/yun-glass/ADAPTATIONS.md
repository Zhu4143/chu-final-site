# Museum host adaptations

Copied from the explicitly requested `yun-liquid-glass` skill on 2026-10-24.
`SOURCE.json` retains the upstream provenance and original asset hashes; those
hashes describe the imported assets, before the host adaptations listed here.

The source lens equations, defaults, spring integration and geometry
helpers remain in `liquidOreSource.js`, `glassInteraction.js` and
`opticalSurfaceGeometry.js`. No music API, React runtime or demo scene is needed.

`liquidGlassPass.js` adds two optional host parameters:

- `sceneTexture`: accepts the museum's already exposed, tone-mapped frame. This
  keeps both its gallery and HDR inspection pipelines intact, without a second
  model draw or repeated ACES/sRGB conversion.
- `domOnly`: copies the original optical result behind DOM text, then restores
  the unmodified scene. Each DOM panel owns its opacity and clipping, preventing
  a duplicate lens from remaining in the background during entrance or exit.

The host also compensates border offsets and parent entrance scaling when placing
copies, caches repeated computed-style reads per frame, and avoids rewriting
unchanged canvas styles. The tests add coverage for external frame input, DOM
opacity ownership and scaling compensation. The existing portable checks remain.

`src/glass.js` owns DOM registration, the GPU frame texture and lifetime. It runs
only in the museum's existing animation loop and shares its renderer. For Three
r184 it explicitly selects texture unit 0 through `renderer.state.activeTexture`
before `copyFramebufferToTexture`; otherwise an already bound sampler can leave
the copy writing into the half-resolution blur texture on unit 1.

The museum reduces chromatic aberration to `0.03` because its bright linear
ceiling lights exaggerate RGB fringes. Other source optics and the `0.008` hover
scale ceiling are retained. Standalone controls explicitly have zero body tint;
menus may use small local contrast tints.

The reading panel also has zero body tint. Its CSS `--glass-frost: 1` opts into
the `LIQUID_ORE_CARD_FROST` shader branch, mixing a stronger blur of the same
scene with the existing refraction offsets. Text and rim highlights stay sharp.
Two quarter-resolution blur passes run only while a visible panel requests local
frost; other controls retain the original clear material and rendering cost.
The former opaque reading mask in `inspection-renderer.js` has been removed.
The reader now contains only its optical canvas, clear DOM text and controls;
CSS backdrop blur provides a transparent fallback if the optical pass is off.

The museum header and all `museum-dialog` variants (guide, curator note, map
and artifact information) share the reading frost setting. They reuse the same
two low-resolution blur passes, regardless of the number of visible panels.
Short navigation and inspection controls keep their original clear material.
While a modal is visible, including its exit animation, the host accepts only
its foreground lens. This avoids baking background control lenses into the
reader copy; after it closes, ordinary surfaces are registered again.
