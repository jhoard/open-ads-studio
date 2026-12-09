---
version: 1
slug: "src-app-packaging-packagingstudio-tsx"
primary_target: "src/app/packaging/PackagingStudio.tsx"
related_targets: ["src/app/packaging/packaging.css","src/app/packaging/BriefEditor.tsx","src/app/packaging/SavedBrief.tsx","src/app/studio/WorkspaceNav.tsx","src/app/studio/Studio.tsx","src/app/studio/workspace-navigation.css"]
---

# Packaging workspace

Operate surface for designers and brand owners importing a URL or Markdown brief, reviewing concepts and refining one selected artifact. User approved all five critique issues across both studios and explicit Brief / Concepts / Refine views. Preserve generation, ownership, recovery and export behavior.

## Direction contract

THESIS: Give each decision a place. Creation uses Brief, comparison uses Concepts, and refinement keeps one large image beside its controls instead of beneath an unbounded history feed.

OWN-WORLD: Existing neutral graphite studio, Geist interface, muted lime actions, bordered native controls. Customer colors live in the artwork. A shared compact app switcher spans both studios.

STORY: Import and review a grouped draft, generate three directions, inspect one at full size, refine from its immutable saved brief, compare parent and child, export. Draft changes explicitly create a new set. History remains available in compact version groups.

FIRST VIEWPORT: A 64px shared header, compact Packaging title and three task buttons. Returning users see concepts immediately. Refine places a large image left and a 320px inspector right; mobile stacks the same selected image and controls without the old form above it. Brief has a visible generation action and grouped optional details.

FORM: seed: none (pinned). User: "ok fix all five across both studios and use the Brief / Concepts / Refine views". Purposeful selection changes the stable review stage; background polling announces completion without moving focus. No decorative motion or marketing hero.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
