# Tactical adaptation (initial implementation)

Baseline: 33369bd825195bb4b7e1abbda4f58ec68850d932.

- Reusable observation-based vertical-pattern detection, bounded positioning adaptation, and safety-preserving facing selection.
- High-proficiency ranged controllers can temporarily retain a supported independent height or change spacing after a net-health deficit (default map only). The selected supported destination remains stable during a bounded hold; repositioning may use directly reachable adjacent platforms. This health proxy is not attributed combat damage.
- Archer candidate evaluation includes safe vertical alternatives, bounded near-future preparation and uncertainty weighting. The generic height reward is removed for high-proficiency Archer; actual/near-future shot value replaces it. If firing is outside the bounded preparation window, movement continues to use the existing safe navigation goal rather than a second height bonus.
- Automatic archer burst facing is corrected only when a legal movement candidate is at least as safe as the selected movement. Human controls, engine physics, attack stats and RNG are unchanged.
- The high-proficiency gate uses existing character, prediction and learning settings, not a new difficulty flag. Lower skill levels retain their existing movement reward and candidate selection.
- Initial thresholds (500 ms hold, 1,400 ms retry, 300 ms shot preparation, six shot candidates) are provisional. Compare fixed-seed baseline/candidate results before enabling further changes.

Validation: unit tests for adaptation utilities are included. Run lint, typecheck, test, test:engine, test:bench:ai and build; compare the existing AI versus benchmark using the pinned baseline. Decision diagnostics report the active tactical mode, destination, number of shot forecasts and automatic-fire facing correction. Long-range destinations use a bounded geometry/risk heuristic; exact projectile scoring is applied to short-horizon actions. Attributed damage tracking, long-horizon shot-valued platform optimization and full benchmark comparisons remain follow-up work.
