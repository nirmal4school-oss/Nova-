# NOVA OS — Visual Design System & Retro-Futuristic Handheld Architecture

## 1. Visual Identity & Aesthetic Direction

NOVA OS is a **dedicated, controller-first Linux handheld entertainment operating system** engineered for a **720×720 square display** and **1 GB RAM** RK3326-class hardware.

Its design language synthesizes four timeless hardware eras into one cohesive, restrained dark industrial interface:

- **PlayStation Vita LiveArea**: Confident hero presentation of the active title with full-bleed cover artwork, measured dark contrast scrim, and direct primary launch action.
- **PlayStation 2 / PS3 XMB**: Calm, spatial, horizontal-and-vertical controller rhythm, razor-thin architectural dividers, atmospheric near-black surfaces, and zero cluttered web chrome.
- **Classic iPod & Japanese Hi-Fi Audio**: Dedicated, tactile, distraction-free Now Playing view where album art, track metadata, and linear transport controls command the square frame.
- **Minimal Linux Openbox Workstation**: Clean, legible, technical dark desktop utility mode launched strictly on demand without rebooting.

### Anti-Patterns Strictly Prohibited
- No cartoonish icons, toy-like gradients, or emoji artwork (`🎮`, `🎵`, `📁`) inside UI surfaces.
- No generic SaaS web-dashboard card bloat or decorative pill badges.
- No heavy backdrop blur (`backdrop-filter`) or layered translucent glass panels that tax Mali-G31 / 1 GB RAM.
- No continuous idle animations, pulsing dots, or >250ms transition lag.
- No fabricated hardware readings: browser/host preview telemetry must be explicitly labeled `SIMULATED` whenever physical sensors are absent.

---

## 2. Color Palette & Contrast Contract

All text and focus surfaces meet or exceed **WCAG 2.1 AA** contrast (`>= 4.5:1` for body, `>= 3:1` for large titles and active focus outlines).

| Token | Hex / Value | Usage |
|---|---|---|
| `--nova-bg-obsidian` | `#07090D` | Primary viewport canvas (deep near-black, OLED/IPS high-contrast) |
| `--nova-bg-graphite` | `#0D1117` | Primary structured panels, system bar, detail pane |
| `--nova-bg-slate` | `#131922` | Elevated focused card / interactive control surface |
| `--nova-border-hairline` | `rgba(255, 255, 255, 0.08)` | 1px architectural separators & grid rules |
| `--nova-border-active` | `rgba(56, 189, 248, 0.72)` | Focused controller item border |
| `--nova-accent-cyan` | `#38BDF8` | Primary focus ring, active environment indicator, Play CTA |
| `--nova-accent-violet` | `#818CF8` | Secondary audio/collector accent (subtle, restrained) |
| `--nova-accent-amber` | `#F59E0B` | Hardware caution, simulated notice, favourites/classic highlight |
| `--nova-text-primary` | `#F1F5F9` | Primary titles and focused labels |
| `--nova-text-secondary` | `#94A3B8` | Metadata, developer/year subtitles, secondary descriptions |
| `--nova-text-muted` | `#64748B` | Keycap legends, paths, inactive console filters |

---

## 3. Typography & 720×720 Square Spatial Hierarchy

Square `720×720` screens have generous vertical height relative to 16:9 handhelds, making balanced horizontal/vertical rhythm critical for readability at arm's length (~30–40 cm):

- **Display Titles**: `Plus Jakarta Sans` (`600`–`700`, tight tracking `-0.02em`, `text-wrap: balance`).
- **UI Body & Metadata**: `DM Sans` (`400`–`500`, crisp legibility down to `11px` scaled viewport).
- **Technical Telemetry, Key Legends & Paths**: `JetBrains Mono` with `font-variant-numeric: tabular-nums` so timestamps, battery %, playtime, and counts never jitter.

### 720×720 Safe Layout Zones
1. **Top System Strip (`36px`–`40px`)**: Left = `NOVA` wordmark + active environment switcher (`ARCADE · MUSIC · DESKTOP`); Right = compact tabular telemetry (`SIM` badge in host preview, Wi-Fi state, ALSA output, battery %, clock).
2. **Primary Stage (Flex 1)**:
   - **Arcade Home**: LiveArea featured hero strip (artwork + title + metadata + Play / Details / Favourite) over an XMB console filter bar and a balanced 3-column `3:4` cover library grid, or an intentional, calm empty-library onboarding card when zero ROMs exist.
   - **Arcade Game Detail**: Full-stage cinematic split — crisp `3:4` cover art + artwork gallery strip, synopsis, developer/publisher/year/platform/file specs, Play / Favourite / Back actions.
   - **Music (iPod-Inspired)**: Dedicated `Now Playing` hero with prominent `1:1` hi-fi album cover, progress scrubber, Play/Pause/Prev/Next/Shuffle/Repeat/Volume controls, plus tabbed `Queue / Library / Sources` browser wired to `musicEngine.ts`.
   - **Desktop (Openbox)**: Faithful `tint2`-style dark top panel, active window workspace (Terminal, File Manager, Downloads, System Settings, Network `nmtui`, Audio `alsamixer`), and one-button return to Arcade/Music.
3. **Bottom Controller Legend (`32px`)**: Persistent hardware button prompts (`D-Pad Move · A Select · B Back · L1/R1 Switch · M Quick Menu`).

---

## 4. Controller-First Navigation & Motion Budget

- **Unified Inputs**: Arrow keys / D-Pad navigate focus; `Enter` (`A`) confirms or opens detail/launches; `Escape`/`Backspace` (`B`) navigates back or closes overlays; `[` / `]` or `Q` / `E` (`L1`/`R1`) cycle environments (`ARCADE` ↔ `MUSIC` ↔ `DESKTOP`); `H` jumps Home; `M` opens the Quick Menu overlay.
- **Focus Discipline**: Every focusable tile renders a crisp `1.5px` `#38BDF8` outline with subtle elevation shift (`scale(1.015)` max), zero layout reflow, and per-environment focus memory via `core/navigation/navigationController.ts`.
- **Performance Budget**: All transitions strictly `<= 180ms` using compositor-only `transform` and `opacity` properties, respecting `prefers-reduced-motion` automatically.
