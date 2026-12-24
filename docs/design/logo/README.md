# BlueTeamDeck final logo — GLM: check and update the site with this

Locked by the user 2026-12-24. Circular seal: 21 ticks (one signal-orange, rest cobalt = 21 modules), three offset deck cards, B from evidence bars, orange signal slash + blip. Colours: ink #12110F, paper #F5EFE3, cobalt #5B7CFF, orange #FF6B1A, mint #2EE6A8.

Source of truth: `blueteamdeck-logo.svg` in this folder (original geometry, no external assets).

GLM tasks:
1. Implement as inline SVG component, theme-aware light/dark (swap ink/paper), no hotlinked images.
2. Use in sidebar/header brand, login/landing, favicon + app icons (16/32/180/512, generate from SVG), OG image, certificate seal, AAR header.
3. Intro animation CSS/SVG, prefers-reduced-motion respected, max ~2.5s, skippable, never blocks login: cards build, 21 ticks light sequentially, radar sweep, orange threat blip approaches, mint shield pulse blocks it with verified tick, wordmark "BlueTeamDeck" + tagline "Learn the desk. Work the signal." reveals.
4. Verify both themes screenshots, favicon loads, reduced-motion static, no layout shift. Ship with next Git action approval; raw evidence in report.
