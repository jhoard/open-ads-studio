---
name: Open Ads Studio
description: A calm, precise, capable workspace for product ads and packaging concepts.
colors:
  accent: "#b9d780"
  canvas: "oklch(0.145 0.004 145)"
  panel: "oklch(0.19 0.004 145)"
  raised: "oklch(0.235 0.004 145)"
  ink: "oklch(0.94 0.005 145)"
  muted: "oklch(0.73 0.006 145)"
  line: "oklch(0.32 0.005 145)"
  line-strong: "oklch(0.55 0.006 145)"
  ok: "#8fc29b"
  warn: "#e2b764"
  error: "#ec8b7f"
typography:
  headline:
    fontFamily: 'Geist, "Helvetica Neue", Arial, sans-serif'
    fontSize: "24px"
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: "-0.02em"
  title:
    fontFamily: 'Geist, "Helvetica Neue", Arial, sans-serif'
    fontSize: "20px"
    fontWeight: 600
    lineHeight: 1.4
    letterSpacing: "-0.02em"
  body:
    fontFamily: 'Geist, "Helvetica Neue", Arial, sans-serif'
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
  supporting:
    fontFamily: 'Geist, "Helvetica Neue", Arial, sans-serif'
    fontSize: "14px"
    fontWeight: 400
  label:
    fontFamily: 'Geist, "Helvetica Neue", Arial, sans-serif'
    fontSize: "12px"
    fontWeight: 500
  button:
    fontFamily: 'Geist, "Helvetica Neue", Arial, sans-serif'
    fontSize: "13px"
    fontWeight: 500
rounded:
  xs: "4px"
  control: "6px"
  sm: "8px"
  artwork: "12px"
  lg: "14px"
spacing:
  space-1: "0.25rem"
  space-2: "0.5rem"
  space-3: "0.75rem"
  space-4: "1rem"
  space-5: "1.5rem"
  space-6: "2rem"
  space-7: "3rem"
components:
  button-primary:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.canvas}"
    typography: "{typography.button}"
    rounded: "{rounded.control}"
    padding: "12px 16px"
  button-secondary:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    typography: "{typography.button}"
    rounded: "{rounded.control}"
    padding: "12px 16px"
  input:
    textColor: "{colors.ink}"
    rounded: "{rounded.sm}"
    padding: "12px"
  studio-navigation-current:
    backgroundColor: "{colors.raised}"
    textColor: "{colors.ink}"
    rounded: "{rounded.sm}"
    padding: "8px 16px"
  workflow-navigation-current:
    backgroundColor: "{colors.panel}"
    textColor: "{colors.ink}"
    rounded: "{rounded.sm}"
    padding: "8px 20px"
  scene-chip:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.ink}"
    typography: "{typography.button}"
    rounded: "5px"
    padding: "12px"
  editor-group:
    backgroundColor: "{colors.raised}"
    textColor: "{colors.ink}"
    rounded: "{rounded.sm}"
    padding: "20px"
  disclosure:
    textColor: "{colors.ink}"
    padding: "12px 0"
  saved-brief:
    textColor: "{colors.ink}"
    typography: "{typography.supporting}"
---

# Design System: Open Ads Studio

## Overview

**Creative North Star: "Neutral graphite studio"**

The neutral graphite studio is calm, precise and capable. Geist gives the interface a consistent working voice; restrained lime identifies actions and state without competing with the creative.

Editing surfaces use visible borders, compact navigation and grouped native controls. The customer’s colors and display typography belong inside artwork and brand previews. This is a working studio for reviewing decisions, with readable supporting text and direct state labels.

**Key Characteristics:**

- Neutral graphite chrome and a restrained lime accent.
- Geist interface typography; customer display faces stay in content.
- Visible field boundaries, explicit selections and keyboard focus.
- Flat work surfaces with space reserved for creative review.

## Colors

Near-black graphite surfaces, off-white ink and a quieter lime accent support the artwork without becoming its theme. The frontmatter preserves the source color notation; CSS custom properties in `src/app/globals.css` remain the implementation authority.

### Primary

- **Muted Lime** (`accent`): primary actions, links, focus outlines and small selected-state signals. A selected navigation item uses neutral surfaces rather than a solid lime fill.

### Neutral

- **Studio Canvas** (`canvas`): the page, shared header and unadorned preview background.
- **Graphite Panel** (`panel`): inspector surfaces and selected workflow navigation.
- **Raised Graphite** (`raised`): hover states, editor groups and selected studio links.
- **Off-white Ink** (`ink`): headings, body copy and control values.
- **Quiet Ink** (`muted`): supporting explanations, metadata and unselected navigation.
- **Surface Line** (`line`): group dividers and subtle container borders.
- **Control Line** (`line-strong`): field boundaries and stronger selected borders.

The sunken field/stage surface mixes panel with canvas (55% panel). The soft selection surface mixes the accent with transparency (18% accent). These are source-derived CSS colors, not an additional brand palette. Existing semantic colors `ok`, `warn` and `error` communicate status alongside text.

### Named Rules

**The Customer Content Rule.** Keep customer colors and display typography inside brand previews and creatives; studio chrome keeps its own neutral identity.

**The Visible State Rule.** Pair selected color treatments with a border, current-state semantics, a check or an explicit state label.

## Typography

**Interface Font:** Geist, with Helvetica Neue, Arial and sans-serif fallbacks.
**Mono Font:** Geist Mono, with ui-monospace and monospace fallbacks, for existing compact metrics and technical values.

**Character:** Direct, restrained and readable. The interface uses a single sans-serif family; brand specimens retain their own scoped font variables.

### Hierarchy

- **Headline:** Packaging page headings use the frontmatter headline role; they reduce to the title size on narrow screens.
- **Title:** Reused Packaging view headings and guidance headings use the title role. Ads section headings also use this size with their own observed line height (1.3).
- **Body:** The base body role supplies the inherited reading rhythm. Working views commonly use the smaller supporting role for descriptions and controls.
- **Label:** Compact metadata and saved-brief terms use the label role. Form labels remain visibly associated with native fields.
- **Button:** Shared actions use the button role. Studio links and Packaging task buttons use larger text (14px) appropriate to navigation.

The Ads page title is an existing larger treatment (34px, weight 700, line height 1.15); it is not a second global headline scale. Large customer type specimens are brand content. There is no studio marketing-display role.

### Named Rules

**The Working Type Rule.** Use Geist for interface headings, controls and prose. Customer display faces are content, not navigation or form typography.

## Layout

Use the observed spacing scale for control gaps, field grouping and section separation. Compact gaps use the smaller steps; sections use larger intervals and a divider when useful. Shared controls and navigation targets generally have a minimum height (44px). This is a recurring control treatment, not a claim that every link has the same box.

A compact shared header precedes both studios (minimum height 64px). Workspaces reserve a substantial region for creative review beside controls at desktop widths, then reflow vertically. The Product ads rail and inspector collapse into a single reading order at its existing breakpoint (800px); Packaging task views stack at their existing breakpoint (767px). Packaging’s intermediate adjustment occurs at 1100px. These are surface-specific responsive behaviors, not a universal grid requirement.

Packaging uses a bounded workspace (maximum width 1440px). Supporting prose is constrained where appropriate (up to 65ch in view descriptions). Specific Brief, Concepts and Refine compositions belong in the Packaging surface contract, not the global system.

## Elevation & Depth

Work surfaces rely on tonal layering and visible borders. The shared header, Packaging cards and artwork container are flat. Existing Product ads recipe selectors and creative preview media retain scoped shadows; they do not establish a general floating-card style.

### Shadow Vocabulary

- **Selector rest:** `--shadow-rest`, a subtle lower edge used by Ads direction tiles and recipe cards.
- **Selector lift:** `--shadow-lift`, the existing recipe-card hover shadow.
- **Selection control:** `--shadow-check`, confined to existing recipe checks.
- **Creative stage:** `--shadow-stage`, confined to Ads preview media.

Exact source values and selection-ring recipes live in the sidecar. These are existing component treatments, not new elevations to apply to every surface.

### Named Rules

**The Quiet Surface Rule.** Use tonal separation and borders for editor surfaces. Preserve the scoped depth treatments of existing creative previews and selectors rather than spreading them across the workspace.

## Shapes

Use gently curved rectangles with thin borders. Native fields, shared navigation and editor groups use the small surface radius; primary and secondary buttons use the control radius. Artwork containers use a larger curve. Existing recipe cards use the largest recorded card radius. Keep artwork contained within its review region and preserve the image’s proportions.

Radius follows the component’s established treatment rather than forcing every element to one number. The scene-choice chip is an existing compact rectangle (5px radius), not a pill. Borders remain visible at rest; selection can strengthen a border without changing layout.

## Components

### Buttons

Shared actions are compact, legible rectangles. Primary actions use Muted Lime with Studio Canvas text. Secondary actions use a transparent background, Off-white Ink and a Control Line border. Both inherit the shared padding and control radius. Hover brightens the action (filter 1.1); disabled actions retain a neutral background and readable subdued text. The existing button focus outline uses the accent (2px, offset 2px).

### Chips

Scene choices are full-width compact selections within the Ads editor group. Default chips use the canvas and a strong border; selected scene chips use the soft accent surface and accent border. The check slot and pressed semantics carry state alongside color. Ordinary chips elsewhere retain their own quieter raised selection surface.

### Cards / Containers

Editor groups collect related controls on Raised Graphite with a Surface Line border and the small surface radius. Packaging concept cards and artwork stages use the artwork radius, contained imagery and visible captions. They have no ambient shadow. Selection and review affordances remain explicit in text and focus treatments.

### Inputs / Fields

Use native labeled controls with Off-white Ink, a sunken surface and Control Line border. Shared fields use the small surface radius and internal padding (12px). Ads editor-group inputs use the canvas and control radius. Textareas resize vertically. The native field focus outline uses the accent (2px, offset 0); global keyboard focus covers links, buttons, summaries and other controls. Existing invalid-field styling uses the error color.

### Navigation

Studio navigation is a compact row of text links. The current studio gains a raised background, strong border and heavier type; hover uses the same neutral surface. Task navigation uses buttons with current-step semantics, a visible neutral container and a small accent number. On narrow Product ads screens, workflow navigation becomes a horizontal row. Keep focus visible and preserve accessible navigation names.

### Disclosures and Saved Briefs

Optional detail uses native disclosures with a visible summary and dividing line. Summary metadata is quieter and smaller. Saved briefs use definition lists: muted compact terms above readable values, with long content wrapping naturally. These patterns provide detail without competing with the artwork.

## Do's and Don'ts

### Do:

- Do keep the studio neutral and apply customer identity only within brand content.
- Do preserve readable field borders, visible keyboard focus and textual selection cues.
- Do group related fields and keep optional detail in native disclosures.
- Do use the shared studio switcher and let task navigation identify the current step.
- Do reflow controls and artwork in a meaningful reading order and honor reduced motion.

### Don't:

- Don’t turn the editor into a marketing landing page or crowd a narrow form with an oversized brand poster.
- Don’t communicate selection through color alone.
- Don’t import customer colors or customer display faces into studio navigation.
- Don’t add decorative motion that delays a task.
