---
title: 'Tolerance: Why Two Parts That Fit in CAD Don’t Fit in Real Life'
description: 'The model fits perfectly. The printed parts refuse to meet. Clearance, tolerances, and the small errors that add up to a very stubborn assembly.'
pubDate: 2026-09-12
---

You draw a 10 mm peg. You draw a 10 mm hole. In CAD, the peg slides into the hole with the quiet confidence of something that has never encountered matter.

Then you print them. The peg gets halfway in, sticks, and turns a five-minute assembly into an investigation involving sandpaper.

The [3D printing post](/blog/3d-printing-from-sketch-to-solid/) gave the short version: leave clearance, and test the fit before printing the whole thing. This is the longer version — what that gap is doing, how much of it survives manufacturing, and why three individually acceptable parts can still make an assembly that doesn't work.

## The dimension is a target

The number in CAD is the **nominal dimension**: the size you're aiming for. A manufactured part has an actual dimension, which you discover with a measurement.

**Tolerance** defines how far that dimension is allowed to vary. Specify a peg as `10.00 ± 0.15 mm`, and you're accepting diameters from 9.85 to 10.15 mm. That is a 0.30 mm-wide tolerance range. Writing it down doesn't make the printer capable of holding it; measuring the parts tells you whether the process meets the requirement.

**Clearance** is the space between mating parts. A perfectly round 10.00 mm peg inside a perfectly round 10.20 mm hole has 0.20 mm of *diametral* clearance: hole diameter minus peg diameter.

When they're centered, that leaves **0.10 mm on each side**. Ask someone to “add 0.2 mm of clearance” without specifying whether you mean per side or across the diameter, and you can get two quite different models.

That distinction is the foundation of [engineering fits](https://formlabs.com/blog/understanding-accuracy-precision-tolerance-in-3d-printing/): the space you intend and the dimensional variation you permit have to work together.

> Clearance is the gap you design. Tolerance is the variation you allow. Some of that variation can spend your gap before you ever assemble the parts.

## Where the gap goes

Suppose our peg is `10.00 ± 0.15 mm` and the hole is `10.20 ± 0.15 mm`. These are illustrative limits, not a claim about any particular printer.

| Dimension | Smallest allowed | Largest allowed |
| --------- | ---------------- | --------------- |
| Peg diameter | 9.85 mm | 10.15 mm |
| Hole diameter | 10.05 mm | 10.35 mm |

The nominal gap looks comfortable. But assembly doesn't happen between nominal numbers. It happens between whichever two parts you pick up.

```text
Nominal clearance:
10.20 − 10.00 = 0.20 mm

Tightest allowed combination:
10.05 − 10.15 = −0.10 mm

Loosest allowed combination:
10.35 − 9.85 = 0.50 mm
```

The negative number means **interference**: the peg is bigger than the opening. Both dimensions can pass inspection, yet the peg won't slide in. At the other extreme, the same design can feel loose.

For this simple diameter check, guaranteed clearance requires the *smallest permitted hole* to be larger than the *largest permitted peg*. Real fits also depend on roundness, alignment, and surface texture; a diameter measured at one spot doesn't describe the whole surface.

Interference isn't automatically a defect. Press fits use it deliberately. But a sliding joint, a removable lid, and a pressed-in pin need different fits. Decide what the connection must do before choosing its dimensions.

## The printer adds its own geometry

A filament printer lays down beads of plastic. Those beads cool, surfaces acquire layer texture, and geometry that was smooth on screen becomes a collection of toolpaths. Material, orientation, calibration, and settings all affect the result — which is why [Prusa's modeling guide](https://help.prusa3d.com/article/modeling-with-3d-printing-in-mind_164135) explicitly avoids a universal fit value.

One particularly annoying example is **elephant foot**: the first layer spreads wider against the bed. A peg can be fine along most of its length and still refuse to enter because of a lip at its base. [Elephant-foot compensation](https://help.prusa3d.com/article/elephant-foot-compensation_114487) targets that first-layer expansion; making the entire peg smaller would also loosen the section that was already correct.

That suggests a useful habit: **find where the parts touch before changing a dimension**. Does the peg catch at the entrance, bind halfway through, or resist only when a second screw is tightened? Those are different clues. “Doesn't fit” describes the result, not the cause.

## Small errors travel in groups

Now put three spacers end to end inside a pocket. Each spacer is `10.00 ± 0.15 mm`. The pocket's internal length is `30.50 ± 0.20 mm`.

In CAD, the spacers occupy 30.00 mm and leave 0.50 mm spare. In the tightest allowed assembly:

```text
Longest spacer stack:
3 × 10.15 = 30.45 mm

Shortest pocket:
30.50 − 0.20 = 30.30 mm

Remaining space:
30.30 − 30.45 = −0.15 mm
```

Three good spacers. One good pocket. No room to assemble them.

This is **tolerance stack-up**: several dimensions contribute to one final relationship. In this example, the stack length can vary by ±0.45 mm, and the pocket adds another ±0.20 mm to the uncertainty in the remaining space. The nominal 0.50 mm gap cannot cover a worst-case reduction of 0.65 mm.

Not every batch will hit those extremes. But “the errors will probably cancel” isn't a guarantee, especially when the same manufacturing bias could make all three spacers too long.

Before tightening every dimension, see whether the design can remove a dependency. Could one spacer replace three? Could an adjustable stop set the final position? A shorter chain of dimensions gives fewer errors a vote.

## Put precision where the job needs it

A bracket doesn't need every surface to be equally exact. It needs its mounting features to place the thing it holds correctly.

Take the printed sensor housing in the [gantry build](/blog/pick-and-place-gantry/). The article describes a reprint to stop the housing interfering with the ultrasonic echo. It's a useful reminder that a part's job includes more than accepting its screws: sensor position, viewing clearance, and the surrounding geometry all matter.

For a bracket like that, choose a meaningful reference surface — the face that sits against the machine, for example — and dimension important features from it. Otherwise, measuring one feature from another can quietly build a chain of errors into the layout.

Then give assembly some help:

- **A small entrance chamfer** helps a peg find a hole. It guides insertion; it doesn't fix an undersized bore farther in.
- **A slotted mounting hole** allows adjustment in one direction before tightening. Use it where adjustment is acceptable, not where the hole must locate a part precisely.
- **An accessible screw** lets you secure and service a joint without relying on a guessed friction fit.

The question is specific: which surfaces locate the part, which hold it, and which just need to stay out of the way?

## Print the question first

Before printing a whole enclosure to find out whether its lid fits, print a short section of the rim and lid. Before committing to a motor bracket, print the mounting face.

For an illustrative 10.00 mm peg, a first experiment might use holes modeled at 10.10, 10.20, 10.30, and 10.40 mm. Label them by their **nominal diametral clearance**: 0.10, 0.20, 0.30, and 0.40 mm. These are test candidates, not recommended fits for every machine.

Keep the material, orientation, and relevant slicer settings the same as the intended part. Preserve the engagement length where possible: a shallow ring can pass over a peg that binds inside a long sleeve. Let the pieces cool before comparing them.

Use the [calipers from the toolkit](/blog/tools-everyone-should-own/) to investigate the result, measuring at several positions and directions. Also try the actual mating component. A single diameter reading cannot tell you how the joint feels through its full travel.

Record what worked and under what conditions. A test piece is evidence for that geometry and process; validate the full assembly too, especially if it is much larger or shaped differently.

Then put the successful clearance into a named CAD parameter. The next revision should inherit a deliberate decision, rather than another round of “make it a little bigger.”

---

CAD makes it easy to design two parts that occupy the right places. Manufacturing asks whether imperfect versions of those parts can still do the job.

Choose the fit, check the tightest combination, and print the smallest useful test. The goal is an assembly that goes together because you made room for reality — with the sandpaper still in the drawer.
