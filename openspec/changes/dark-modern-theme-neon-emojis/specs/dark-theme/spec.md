## ADDED Requirements

### Requirement: Dark background colors
The application MUST use dark background colors as the default theme. The main background SHALL be a dark shade (#0a0a0f or darker) and content areas SHALL use slightly lighter dark tones (#121218) to create visual depth.

#### Scenario: Main application background
- **WHEN** the application loads
- **THEN** the main body background MUST be dark (#0a0a0f)

#### Scenario: Content card backgrounds
- **WHEN** a content card or panel is rendered
- **THEN** the background MUST be a slightly lighter dark tone (#121218)

### Requirement: Light text on dark backgrounds
All text content MUST have sufficient contrast against dark backgrounds. Primary text SHALL be light colored (#e0e0e0 or lighter) and secondary text SHALL use muted grays (#888899).

#### Scenario: Primary text visibility
- **WHEN** primary text is displayed
- **THEN** the text color MUST be at least #e0e0e0 for WCAG AA compliance

#### Scenario: Secondary text visibility
- **WHEN** secondary or muted text is displayed
- **THEN** the text color MUST be #888899

### Requirement: Dark theme CSS variable system
The theme MUST use CSS custom properties (variables) for all color values. This SHALL allow for easy maintenance and future theme variations.

#### Scenario: CSS variables are defined
- **WHEN** the theme CSS loads
- **THEN** the following variables MUST be defined: --bg-primary, --bg-secondary, --text-primary, --text-secondary

#### Scenario: Components use CSS variables
- **WHEN** a Vue component renders
- **THEN** the component SHOULD reference theme CSS variables for colors