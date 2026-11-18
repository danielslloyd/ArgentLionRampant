# Assessment

Two questions: **A.** how authentic are the Strict options, and **B.** which workflow features would make
the design workspace better. Ratings use four levels: **Sound** (matches heraldic practice),
**Simplified** (right idea, reduced form), **Questionable** (defensible but likely to mislead), **Wrong**.

---

## A. Authenticity of Strict mode

### A.1 Tinctures and furs

| Item | Rating | Notes |
|---|---|---|
| Or, Argent, Gules, Azure, Vert, Sable | Sound | The core six. Shades are not fixed in heraldry; any clear red is Gules. The "Medieval pigments" rendition is a fair period look. |
| Purpure | Sound | Authentic, but rare before the 15th century. The generator weights it at about a tenth of Gules, which is roughly right. |
| Tenné, Sanguine, Murrey (stains) | Questionable | Mostly a creation of Tudor-era heraldic writers. They appear in liveries and badges far more than in arms. They're offered under "Stains (rare)" and the generator never uses them. **Recommendation:** hide them behind an "include stains" switch in Strict. |
| Ermine, Ermines, Erminois, Pean | Sound | Ermine is early. The three variants are later (16th century onward) but well established. The spot is an original drawing in the conventional three-dot-and-tail form. |
| Vair, Counter-vair, Vair en pointe, Potent | Simplified | Correct patterns. Real vair sizes vary ("vair", "gros vair", "menu-vair") and are drawn freehand. Here they're one tile size. Vair-en-point/vair-in-pale variants beyond these four are missing. |
| Bleu celeste, carnation, proper | Sound (excluded) | Correctly kept out of Strict's picker. "Proper" exists only as an exemption in the rule checker. |

### A.2 Rule of tincture

**Sound, with stated limits.** The checker flags metal on metal and colour on colour for ordinaries on the
field, charges on the field, and charges on ordinaries. It exempts the things heraldry exempts: furs,
proper, counterchanged items, and anything lying across a party field. A colour-on-colour chief is noted
as possibly *cousu*. It warns rather than blocks, which is right, because famous violations exist (the
arms of Jerusalem) and some traditions (Iberian bordures, Italian political chiefs) break it often.
Limits:
- It samples five points per charge, so a large charge partly over an ordinary can be misjudged.
- It doesn't know that details (armed and langued, crowns, collars) are exempt by convention; it only
  ignores them because they aren't separate layers.
- Patterned fields (barry, chequy) are always exempt. Strictly, a charge lying wholly on one piece is
  not, but the convention is lenient.

### A.3 Field divisions

| Item | Rating | Notes |
|---|---|---|
| Per pale, fess, bend, bend sinister, chevron, saltire; quarterly; tierced per pall/pale/fess | Sound | Bend lines run from dexter chief through the fess point. |
| Paly, barry, bendy, bendy sinister, chevronny, gyronny, chequy, lozengy | Sound | "Barry of six" counts pieces, as it should. |
| Quarterly | Simplified | Here quarterly is only a two-tincture *division*. In real arms it's usually *marshalling*: four separate coats. That's the biggest structural gap (see B.4). |
| Missing | — | Enté en pointe (common in Spain and Germany, e.g. Granada), per pale and per chevron combined, barry-bendy and paly-bendy, fusilly, fretty, masoned, and the French chapé, chaussé and vêtu. |

### A.4 Lines of partition

| Item | Rating | Notes |
|---|---|---|
| Wavy, indented, dancetty, engrailed, invected, embattled, raguly, dovetailed | Sound | Engrailed points face outward from the ordinary and invected the reverse. That's done by orienting every polygon clockwise. An *embattled* fess, bend or chevron is crenellated on the upper edge only (fixed during this review: both edges is *bretessed*). |
| Nebuly | Simplified | A parametric approximation of the interlocking cloud lobes. It reads correctly but is more regular than period drawings. |
| Dancetty | Sound | About three teeth across, as convention requires. |
| Missing | — | Potenty, urdy, rayonny, bretessed (as its own option), arched/enarched, and flory-counter-flory (needed for the Scottish double tressure). |

### A.5 Ordinaries and subordinaries

| Item | Rating | Notes |
|---|---|---|
| Chief, pale, fess, bend, bend sinister, chevron, cross, saltire, pall, pile | Sound | Widths sit within the range writers give (a fifth to a third of the shield). The chief is lowered fess-wards correctly: the field shrinks and the fess point moves. |
| Bordure, orle, canton, quarter, flaunches, label | Sound | The bordure and orle follow each shield's curve with a true perpendicular inset. Label points are simplified trapezoids. |
| Bars, pallets, bendlets, chevronels | Sound | Diminutives with counts. |
| Base | Questionable | Valid in some traditions, but rare in English blazon, where *a base* is often terrain. |
| Fimbriation in Strict | Sound | Fimbriated crosses are good heraldry. |
| Missing (high value) | — | **Cotises** (a bend cotised is very common in English arms), **tressure** and double tressure (Scotland), **fret**, **inescutcheon/escutcheon**, gyron, pile reversed, pall reversed (shakefork), and **patterned ordinaries** (a fess chequy as in Stewart, a bordure compony, a bend vair). The renderer can fill an ordinary with a fur but not with a division. |

### A.6 Charges

**Original drawings (MIT, in this build).**

| Charge | Rating | Notes |
|---|---|---|
| Mullet, mullet of six, mullet pierced, estoile | Sound | Correct point counts; the estoile has wavy rays. In Scottish blazon a "mullet" is sometimes a spur-rowel; not modelled. |
| Roundel (named by tincture), annulet, lozenge, mascle, rustre, fusil, billet, fountain, goutte | Sound | The blazon uses bezant, plate, torteau, hurt, pomme, pellet and golpe, and *goutty d'or / de sang / de larmes*. These are authentic English terms. |
| Crosses: couped, pattée, Maltese, potent, crosslet, crosslet fitchy, saltire couped | Sound | Names and forms correct; drawings are plain. |
| Fleur-de-lis (simple), heraldic rose (barbed and seeded), trefoil slipped, quatrefoil, cinquefoil | Simplified | Recognisable, but not period-shaped. A Commons fleur should replace the simple one once downloaded and verified. |
| Sun in splendour (faceless) | Questionable | *In splendour* implies a human face. Faceless, it should be blazoned *a sun* or *a sun rayonny*. |
| Crown | Questionable | Heraldry distinguishes coronets by rank, plus mural, Eastern, naval and celestial crowns. One generic crown is a placeholder. |
| Chess rook | Wrong form | It's drawn like a modern castle-shaped rook. The heraldic chess-rook has a split top with two outward-curled horns. Use the Commons (Fox-Davies) version and retire this drawing. |
| Tower, castle, key, sword, arrow, anchor, bell, horseshoe, escallop, tree, escarbuncle | Simplified | Correct objects, simple drawings. The "tree" should be a named species (oak, pine), ideally eradicated. |

**Curated Wikimedia Commons charges (pending download).** 154 files. Most are from the *Coa
Illustration* series, which redraws A. C. Fox-Davies' *A Complete Guide to Heraldry* (1909) in a consistent
line style. A few are from Sodacan and the French *Meuble héraldique* series.
- **Strength:** Fox-Davies is a standard authority, and the attitude names (passant guardant, segreant,
  trippant, displayed, in her piety, sejant erect) are correct.
- **Caveat on style:** this is Edwardian heraldic art, not medieval. It suits Strict, but the "Medieval
  pigments" rendition plus Victorian line art is a mixed signal. A period-style art set (13th–15th
  century roll-of-arms style) would be the authentic upgrade.
- **Caveat on mixed sources:** Sodacan's coloured lions and the Fox-Davies line art differ in line weight
  and level of detail. Shown side by side they look inconsistent.
- **Caveat on curation:** the list was built from file names and Commons categories without seeing the
  images, because Wikimedia rate-limited this machine's downloads. These mappings are the most likely to
  be wrong and need a visual check after `npm run assets:commons`:
  - "Coa Illustration Elements Plant Lily" as the fleur-de-lis (it may be a natural lily).
  - "Planet Moon" as a *decrescent* (the direction is unverified).
  - "Pot Calyx" as a chalice.
  - "Animal Trout" as a generic *fish naiant*.
  - "Animal Monkey Statant" (may include a collar or chain).
  - "Lamassu", "Heraldic condor" and "Kiwi proper", which come from outside the two main series and
    may carry their own colours and framing.

**Tier placement of Commons charges.** These are sound for Strict: lions in their attitudes, eagle and
double-headed eagle, griffin, dragon, wyvern, unicorn, pegasus, cockatrice, phoenix, heraldic tyger and
antelope, salamander, pelican in her piety, paschal lamb, mermaid, triskelion of legs (Isle of Man),
lymphad (Scotland), crosses of Toulouse and Calatrava, elephant and castle, popinjay, peacock in his pride,
garb, thistle, pomegranate (Granada), escarbuncle, pheon, hunting horn, falcon belled. A few are
borderline:
- *sphinx*: real, but post-1801 British.
- *church*, *book*: mostly civic and academic arms of the 19th–20th centuries.
- *shamrock*: late as a heraldic charge.
- *scimitar*: genuine, but mostly Central European rather than English.

They're all defensible, but they could carry an "after 1700" flag.

### A.7 Shapes

| Shape | Rating | Notes |
|---|---|---|
| Heater | Sound | The classic 13th–15th-century form. |
| Norman kite | Sound, early | Pre-dates systematic heraldry (11th–12th century). Fine as an "earliest" option. |
| Iberian (round base) | Sound | 15th century on, standard in Spain and Portugal. |
| French | Questionable as default for France | The modern French shield is 17th century. A medieval French shield is a heater. The France tradition currently prefers this shape. |
| Lozenge | Sound | For women's arms. The app doesn't explain that use. |
| Oval cartouche | Sound | Italian and ecclesiastical usage. |
| Banner (rectangle) | Questionable default | A medieval banner of arms is square or taller than wide. Strict should default banners to 1:1 or 4:5, not 3:2. Swallowtail and gonfalon are fine as standards and Italian civic banners. |

### A.8 Arrangement of charges

Sound for common cases:
- Three charges sit two and one; six sit three, two and one; ten sit four, three, two and one.
- Eight go in orle.
- Between a fess, two go above and one below.
- Between a chevron, two go in chief and one in base.
- Between a bend, they go in sinister chief and dexter base.
- Between a cross or saltire, one goes in each angle.
- Five on a cross sit on the centre and arms; three on a chevron sit on the apex and arms.
- A semé is drawn under the ordinaries because it belongs to the field. This was corrected during
  review; before, a bordure could be strewn over.
- Charges are clipped by the shield edge, which is correct for semé.

Two cases are simplified:
- **Charges on a bend** stay upright. Authorities differ on whether they turn "bendwise", so this should
  be a toggle.
- **Different charges sharing one ordinary** (*between two mullets in chief and a crescent in base*)
  aren't modelled: every group is placed independently.

### A.9 Blazon

**Mostly sound.** These match modern English practice:
- Field first, then the principal ordinary with its *between* and *on* charges, then the chief, bordure,
  canton and label.
- *As many*; tinctures capitalised; lines after the ordinary (*a fess wavy Argent*); counts for
  diminutives (*two bars*); *a label of three points*; *fimbriated*; *counterchanged*.
- Special roundel and semé names (*bezanty*, *crusily*, *semé-de-lis*).
- The default two-and-one left unsaid.

Gaps:
- No tincture economy (*of the first*, *of the field*); that's a style choice, but it's period-flavoured.
- No *in chief* or *in base* for charges placed there without an ordinary.
- No *over all* or *debruised* for charges overlapping an ordinary.
- *Contourné* is French and Scots usage; English blazon says *to sinister*.
- *Reversed* and *inverted* are used loosely for rotated beasts.

**Recommendation:** add round-trip tests against a corpus of real blazons once a parser exists (B.2).

### A.9b Heraldic traditions (regions in Strict)

**Impressionistic.** The tradition presets nudge shapes, favoured ordinaries and tinctures, but the weights
are informed guesses, not counts from an armorial. Specific misses:
- **Poland-Lithuania:** clan arms (*herby*) are dominated by unique geometric signs (Abdank, Ogończyk,
  Topór, Jastrzębiec, Pilawa, Lis) with a single argent charge on gules or azure. The generator doesn't
  produce those signs.
- **Italy:** political chiefs (the chief of Anjou, the chief of the Empire) are characteristic and
  missing.
- **Scotland:** compony bordures, the fess chequy and cadency by bordure are missing (they need patterned
  ordinaries).
- **England:** cadency marks (crescent, mullet, martlet, annulet…) are missing.
- **Germany:** crests, helmets and mantling are half of German heraldry. There's no full achievement
  (B.4).

**Recommendation:** calibrate the generator from real data. Candidates are Papworth's *Ordinary*,
Rietstap's *Armorial général*, Wikidata coats of arms with blazons, or the DrawShield blazon corpus.

### A.10 Summary for Strict

| Area | Overall |
|---|---|
| Tinctures, furs, rule of tincture | Strong; hide the stains by default |
| Divisions, lines, ordinaries | Strong core; add cotises, tressure, fret, inescutcheon and patterned ordinaries |
| Original charges | Correct vocabulary; a few wrong forms (chess rook, faceless "sun in splendour", generic crown) |
| Commons charges | Strong source (Fox-Davies) once downloaded; needs a visual curation pass and style harmonisation |
| Arrangement and blazon | Strong for single-ordinary designs; no multi-group *between* phrases and no marshalling |
| Generator realism | Plausible, uncalibrated |

---

## B. Workflow options for the design workspace

Already in this build: heraldic auto-arrangement, drag-to-free placement (which converts the group to
free positions, and undo restores it), placement *on* any ordinary, counterchanging, semé, live blazon
and rule warnings, undo/redo, autosave, a flag sheet with ZIP export, and a cloth view. The options below
are in order of value for effort.

### B.1 Arrangement and layout (the asked-about area)

1. **Collision-aware auto-arrangement.** Today the engine avoids the *principal* ordinary and a canton.
   Make it avoid everything already drawn: rasterise the occupied area into a coarse mask (for example
   48×56), then place each group by sampling free cells and relaxing positions (a few Lloyd iterations)
   so charges spread evenly. This fixes cases like "a bend and a chief with charges between".
2. **Target any region.** Let a group's placement be a *region*, not just "field" or "on an ordinary":
   one quarter of a quarterly field, the pile, the canton, the base, between the chevron and the chief.
   Add an *in each quarter* mode that repeats a group per region. Most of the geometry already exists as
   region polygons.
3. **Snapping and guides in free mode.** Snap to the named heraldic points (dexter and sinister chief,
   honour point, fess point, nombril, base), to the axis of symmetry, and to other charges' rows and
   columns. Show the points as faint markers while dragging.
4. **Mirrored pairs.** A "symmetric" toggle so dragging one charge of a pair moves its mirror. Add
   "respect" (charges facing each other, *combatant* or *addorsed*) as a pair attitude.
5. **Hierarchical sizing.** Heraldic charges have rank: the principal charge is larger than secondary ones,
   and charges on a chief are smaller. Size groups by rank automatically, and keep one size within a
   group. The second rule is already done.
6. **Optical sizing.** A lion and a roundel in the same square look unequal. Precompute each charge's ink
   coverage and bounding mass, and scale to equal visual weight. That's cheap at build time in the
   Commons pipeline.
7. **Flag star fields.** Star patterns for cantons: staggered rows (the US 50-star algorithm), circles
   (the EU), constellations (the Southern Cross is one charge today), and arcs. Choose by count and box
   aspect.
8. **Orientation on ordinaries.** A per-group toggle for *bendwise* and for *following the chevron*.

### B.2 Blazon as input (two-way blazon)

A parser for a practical subset (field, one or two ordinaries with lines, charge groups with count,
tincture, attitude and arrangement, *on*, *between*, *as many*, chief, bordure, canton, semé terms).
It turns Strict into a tool heraldry people can type into. Round-trip tests (design → blazon → design)
would catch generator bugs too. DrawShield shows this is achievable. Start with a hand-written recursive
descent parser over the vocabulary already in `blazon.js`.

### B.3 Editing ergonomics

- **Multi-select** (Ctrl/Shift-click on canvas and in the layer list) with batch tincture, size and
  delete. The reference app has this.
- **Duplicate, copy and paste layers**; **groups** of layers.
- **On-canvas handles** for size and rotation; arrow keys nudge free-placed charges.
- **Tincture tools:** "replace all Gules with Azure", *invert metals and colours* (a rule-preserving
  recolour), and a tincture scheme lock that makes pickers and the generator favour two or three chosen
  tinctures.
- **One-click fixes from rule warnings:** each warning offers the nearest legal tincture, fimbriation (in
  Modern), or a move onto a contrasting ordinary.
- **Hover previews:** hovering a swatch, charge or line style previews it on the canvas before you click.
- **Per-layer locks plus "Mutate".** Lock what you like (field, charge, palette), then generate 8–12
  variants that change only the unlocked parts. This is the natural successor to "Keep shape".
- **Favourites and recents** in the charge picker; search by blazon term and alias (*leopard* finds a
  lion passant guardant).
- **Mode conversion:** "Convert to Strict" maps hex colours to the nearest tinctures and swaps
  disallowed charges for the nearest allowed equivalent, instead of only flagging them.

### B.4 Heraldic structure

- **Marshalling:** a recursive document (a field can contain sub-coats) for *quarterly of N coats*,
  impalement, dimidiation and inescutcheons. This is the biggest authenticity unlock for Strict.
- **Patterned ordinaries and charges:** fill any ordinary or charge with a division (fess chequy,
  bordure compony, bend vair, lion per pale).
- **Charges on charges**, cotises and tressures.
- **Full achievement:** helm by rank, crest on a torse, mantling, supporters, compartment and motto
  scroll. Even a fixed-layout achievement adds a lot.
- **Cadency marks:** quick-add for English (label, crescent, mullet, martlet…) and Scottish (bordures)
  systems.
- **Hatching (Petra Sancta) rendering:** a monochrome export using standard tincture hatching, for
  print and authenticity.

### B.5 Output and sharing

- **Share links:** encode the document in the URL hash for zero-backend sharing.
- **Arms card export:** the arms with the blazon and credits set beneath, as SVG or PNG.
- **Game-asset export:** sprite sheets plus a JSON manifest (seed, blazon, colours) from the flag sheet,
  and a CLI using the pure renderer (`renderDoc` has no DOM dependency).
- **Licence-aware export:** warn before exporting under CC BY-SA, and offer "original art only" as a
  generator and picker filter.

### B.6 Asset pipeline

- **A visual curation page:** a contact sheet of every Commons charge with its recoloured preview,
  accept or reject, and a per-file override of which colours map to main, second and shade. This is
  needed now (A.6).
- **"Proper" colouring:** keep the original colours as an alternative template, so *a tree proper* or
  *a peacock in his pride proper* works.
- **Normalise line weight** across sources (re-stroke at a consistent width, or use
  `vector-effect="non-scaling-stroke"`), so Sodacan and Fox-Davies art sit together.

### B.7 Recommended next five

1. Run `npm run assets:commons` and build the visual curation page (B.6), adding optical sizing (B.1.6).
2. Collision-aware placement with region targeting and *in each quarter* (B.1.1–2).
3. Blazon parser with round-trip tests (B.2).
4. Per-layer locks with Mutate variants, plus multi-select (B.3).
5. Marshalling and patterned ordinaries (B.4).

---

## Known limitations in this build

- Commons charges are curated with licence metadata but not downloaded (see README). Strict currently has
  no beasts until they are.
- The rule checker samples points; very large charges overlapping several grounds may be misjudged.
- Switching mode keeps elements the new mode doesn't allow (they're labelled in the layer list).
- Arrangement in pennants and burgees uses the hoist half only, so groups there are small.
- Region weights for the generator are hand-set, not measured.
