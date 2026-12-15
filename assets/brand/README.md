# Minimal Productivity Hub visual identity

![Identity overview and launcher-size examples](identity-preview.png)

## Daybreak

An open planner and a low morning sun give the hub an identity of its own. The taller right page leads the eye forward. The left page tilts toward the sun, whose lower edge follows the same angle. The narrow fold is open background, so the two pages stay distinct in a single ink. Three solid shapes carry the idea from a 24 px icon to a full-size signature.

The audience is someone opening their phone to organize an ordinary day. Reminders, Water and Digital Wellbeing share that moment. During exploration we considered a checkmark for completion, a tile grid for multiple tools, and this planner for the day itself. The planner gave each mini-app equal standing. Todoist's brand assets and Things' emphasis on planning provided category references. [Todoist press kit](https://www.todoist.com/press) · [Things](https://culturedcode.com/things/)

## Choose the artwork

| Placement | Source | Usage |
| --- | --- | --- |
| Full name on a light or dark surface | [Light SVG](logos/primary-light.svg) · [Dark SVG](logos/primary-dark.svg) | Use the horizontal signature at 200 px wide or larger when possible. Minimum width 164 px. |
| Raster signature | [Light PNG](logos/primary-light.png) · [Dark PNG](logos/primary-dark.png) | Transparent, 960 × 292. Preserve the aspect ratio. |
| Compact space | [Light mark](logos/mark-light.svg) · [Dark mark](logos/mark-dark.svg) | Use the mark alone from 24 px. Provide the accessible name in the surrounding interface when it identifies the app. |
| Single ink | [Full signature](logos/primary-mono.svg) · [Compact mark](logos/mark-mono.svg) | Use one solid foreground with a contrasting ground. Keep all three shapes and the open fold. |
| Store and launcher | [Square vector](icons/app.svg) · [Opaque 1024 px PNG](icons/app.png) | Shared iOS and legacy Android master. Let the platform apply the outer mask. |
| Android notifications | [Small icon](icons/notification.png) · [Large icon](icons/app.png) | Export the three paths from the [monochrome mark](logos/mark-mono.svg) in white on a transparent 96 × 96 canvas. Keep the full-color launcher artwork for the large icon. |
| Adaptive Android launcher | [Color foreground](icons/android-foreground.png) · [Monochrome mask](icons/android-monochrome.png) | 1080 px transparent layers on a Pine ground. Android can tint the monochrome layer for themed icons. |
| Browser tab | [64 px favicon](icons/favicon.png) | The square icon with the symbol only. |
| Native and in-app launch | [Light source](launch/light.svg) · [Dark source](launch/dark.svg) · [Light PNG](launch/light.png) · [Dark PNG](launch/dark.png) | Center the stacked signature in the viewport. PNGs have transparent 800 × 800 canvases. |

Reserve clear space of at least one quarter of the symbol's height on every side of the visible artwork. On the launcher, use the supplied composition and padding. The Android foreground fits within the central 66 dp safe circle of the 108 dp adaptive layer. Preserve this space when re-exporting. [Android adaptive icons](https://developer.android.com/develop/ui/compose/system/icon_design_adaptive) · [Apple app icons](https://developer.apple.com/design/human-interface-guidelines/app-icons)

## Color

| Color | Hex | Role |
| --- | --- | --- |
| Pine | `#153B32` | Primary dark ground, light-theme wordmark and tall page |
| Paper | `#F6F5EB` | Primary light ground, dark-theme wordmark and tall page |
| Spruce | `#4F7967` | Short page on Paper |
| Mint | `#CBE6CC` | Short page on Pine |
| Ochre | `#92500E` | Sun on Paper |
| Gold | `#F5BC68` | Sun on Pine |

Use a flat ground behind the signature. The warm sun gives the eye one small point of emphasis. In the product, controls and progress indicators follow the user's selected accent. Alerts and destructive actions use the existing semantic theme colors. The brand palette belongs to the launcher, signature and launch surfaces.

## Typography

The two-line signature pairs **Bricolage Grotesque Bold (700)** for "Minimal" with **Instrument Sans Regular (400)** for "Productivity Hub." The outlined SVG lettering preserves the spacing offline and avoids a font download during startup. Each line and symbol element can be edited as vector paths. The font licenses accompany the sources. [Bricolage Grotesque license](logos/BricolageGrotesque-OFL.txt) · [Instrument Sans license](logos/InstrumentSans-OFL.txt)

App screens use the platform typeface and the hub's existing scale. Display titles use 34/40 at weight 700, or 44/52 on wide layouts. Section titles use 19/25 at 700. Body copy uses 15/22, and captions use 13/19. Values are font size/line height in logical units. Use the shared tokens when adding screens. [Hub design tokens](../../src/hub/design.ts)

## Launch and motion

The OS chooses the launch art from its appearance setting. Paper or Pine fills the viewport, and the stacked signature sits in a centered 176-unit square. The React Native loading surface continues that same composition while local storage opens. It scales down if a window leaves less than 16 units of margin per side. Once preferences have loaded, the hub uses its saved theme.

The in-app reveal eases out over 180 ms, moving from 98.5% to full size and 94% to full opacity. The native splash fades into the app over 180 ms. Reduced motion shows the final frame immediately and disables the exit fade. Navigation proceeds as soon as the hub is ready, even during the reveal. The launch screen has one screen-reader label. [Launch implementation](../../src/hub/loading.tsx) · [Native configuration](../../app.json)

## Updating the assets

Edit the corresponding SVG, preserve its viewBox, and export the PNG at the size listed above. Keep the iOS icon opaque and the foreground, monochrome, signature and splash artwork transparent. Review the launcher at 24, 48, 96 and 1024 px. Check the sunlight and spine at the smallest size and preview both splash themes in portrait and landscape.

Launcher and native splash changes take effect in a new native build. For release acceptance, cold-launch a standalone build in both device appearances and verify the handoff to the hub with reduced motion enabled. [Expo splash-screen guidance](https://docs.expo.dev/versions/latest/sdk/splash-screen/)
