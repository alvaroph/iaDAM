## Context

The iaDAM Vue 3 application currently uses default browser styles with minimal custom CSS. Each component has its own scoped styles with basic colors (#1a1a1a backgrounds, #2563eb buttons). There is no unified theme system. The goal is to create a cohesive dark modern aesthetic with neon accents and emoji integration.

## Goals / Non-Goals

**Goals:**
- Implement a complete dark theme as the default UI
- Add neon accent colors for interactive elements (buttons, focus states, highlights)
- Create gradient backgrounds on key UI sections
- Integrate emojis for status indicators and user feedback
- Add glowing neon effects on hover and focus states
- Maintain all existing functionality while enhancing visual appeal

**Non-Goals:**
- Adding light theme toggle (dark-only for this change)
- Changing any component logic or functionality
- Modifying data models or API contracts
- Adding dark mode at the browser/OS level (manual CSS only)

## Decisions

1. **CSS Variables for Theme Colors**
   - Decision: Use CSS custom properties for all theme colors
   - Rationale: Easy to maintain and modify; allows future theming support
   - Alternative: Hard-coded colors in each component (rejected - not maintainable)

2. **Global Theme File**
   - Decision: Create `src/assets/theme.css` imported in main.ts
   - Rationale: Centralizes all theme variables; easy to toggle themes later
   - Alternative: Scoped styles per component (rejected - duplicates theme values)

3. **Neon Effect Implementation**
   - Decision: Use CSS `box-shadow` with color glow and `text-shadow` for elements
   - Rationale: Native CSS, performant, works across browsers
   - Alternative: SVG filters or canvas (rejected - overkill for this use case)

4. **Emoji Integration**
   - Decision: Add emoji as prefix/suffix to text labels, not replace them
   - Rationale: Accessibility - emojis are visual enhancement, not sole indicator
   - Alternative: Emoji-only status indicators (rejected - accessibility concerns)

5. **Gradient Approach**
   - Decision: Linear gradients for backgrounds, subtle repeating patterns
   - Rationale: CSS-native, hardware accelerated, easy to animate
   - Alternative: Background images (rejected - more complex, less flexible)

## Risks / Trade-offs

- **Risk**: Neon colors may cause eye strain for some users
  - → Mitigation: Use neon as accent colors, not primary background. Keep main backgrounds dark but not pure black

- **Risk**: Emojis render differently across platforms
  - → Mitigation: Test on major platforms; use standard Unicode emojis with fallback text

- **Risk**: Animated gradients may impact performance on low-end devices
  - → Mitigation: Use `prefers-reduced-motion` media query to disable animations

- **Risk**: Existing component styles may conflict with new theme
  - → Mitigation: Update all component scoped styles to use CSS variables

## Migration Plan

1. Create `src/assets/theme.css` with CSS variables
2. Import theme.css in `main.ts`
3. Update each Vue component's `<style>` section to use theme variables
4. Test all views ensure consistent dark/neon appearance
5. Verify no functional regressions

## Open Questions

- Should we add a toggle to switch between this dark theme and a light theme? (Out of scope for this change, can be added later)
- Do we want animated gradient backgrounds or static? (Decided: animated for key sections, static for content areas)