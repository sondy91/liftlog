# LiftLog visual direction

The brief: modern, colorful, sleek, welcoming to a beginner, and fast between sets. Retain all local storage and workout logic.

## Tokens

- Cloud `#F3F5FB`: cool page canvas.
- Paper `#FFFFFF`: inputs and primary work surfaces.
- Ink `#1B2440`: text and clear numeric values.
- Iris `#6548E8`: primary actions and the current set.
- Lagoon `#47C7B0`: completed work and secondary workout accents.
- Apricot `#FFB477`: contrasting workout accents.

Use locally bundled Manrope for clear geometric headings and body text, tabular numerals for set entry, and a restrained scale. No condensed gym-poster typography. Typography and actual workout content carry the design; color identifies actions, progress, and workout tiles. Do not add decorative gradients, fake activity charts, or constant motion.

## Layout

Home is a training launchpad: a recognizable brand header, a clear resume action when needed, colorful plan tiles with actual exercises and duration, and a quieter blank-workout action. On wider screens the plan tiles form a grid; on a phone they remain easy to scan vertically.

Active workout is aligned left, with the current exercise and compact previous performance above the set editor. Instructions, demo media, setup memory, and notes are secondary, expandable content. Desktop uses a supporting guide column; phone follows the set editor with that guidance.

Chosen mobile structure:

    Back       Workout name       Time
    Workout progress
    Exercise name
    Last time: weight / reps        expand
    Set   Weight   Reps   RIR       Done
     1     25.5      8     —          ✓
     2     25.5      8     —          ✓
     3     25.5      8     —          ✓
    + Add set
    My setup                        expand
    Instructions / notes            expand
    [Skip exercise]    [Next exercise]

Rejected layout: a large illustration above the exercise name, followed by a full history table and multiple note fields before the first set. That repeats the current hierarchy problem, regardless of colors.

## Media

Remove the generic animated stick figures. Equipment artwork is a small, static identification aid in library lists, not an exercise demonstration. Existing locally stored image/GIF media stays supported and appears in the guide. Exercise-specific instructional demos remain a separate content task; do not imply that an equipment icon demonstrates a movement.

## Scope and acceptance

Restyle the app shell and existing home, workout, library, detail, history and profile screens as one coherent system. Preserve existing records, backups, set editing, RIR, personal setup memory and timer controls. No schema change, no new analytics, no new template/programming features.

Verify the actual home-to-session interaction, completed-set state and timer, history, library/detail and profile layout. Inspect phone-sized screens and a wide layout, check keyboard focus and reduced motion, and run the existing tests/build/lint.

## Delivered

The application now uses this design across the existing screens. The set editor shows weights, reps, optional RIR and completion in compact rows, with a highlighted next set and a mint completed state. Previous performance is a compact expandable summary. Rest, setup notes, instructions and feedback retain their existing behavior. The picker uses a native modal dialog with search focus and Escape dismissal. Navigation uses clear labels and resets the scroll position between screens.

Manrope and its license are bundled in `public/fonts`; the service worker includes the font in its offline cache. All interface and fitness glyphs now use Phosphor Icons through `@phosphor-icons/react`, imported individually and bundled locally. Fitness markers use the library’s duotone weight; interface glyphs use its regular weight. The brand mark and SVG/PNG app icons use Phosphor’s Barbell icon. The static asset license is in `public/Phosphor-LICENSE.txt`. No data schema changed.
