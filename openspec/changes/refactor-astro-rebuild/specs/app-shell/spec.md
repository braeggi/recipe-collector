## ADDED Requirements

### Requirement: Lean server-rendered pages
The system SHALL render all pages on the server with Astro and SHALL ship JavaScript only for interactive islands, with at most 15 KB gzip per page.

#### Scenario: Library page
- **WHEN** `/recipes` is loaded
- **THEN** no application JavaScript is downloaded

#### Scenario: Recipe detail page
- **WHEN** `/recipes/<id>` is loaded
- **THEN** only the servings and Bring! island is hydrated and the total is at most 15 KB gzip

### Requirement: Responsive and accessible layout
The system SHALL provide a bottom tab bar below 768 px and a top bar from 768 px, light and dark themes from `prefers-color-scheme`, visible focus, tap targets of at least 44 px and WCAG AA contrast.

#### Scenario: Phone width
- **WHEN** the app is shown at 375 px width
- **THEN** there is no horizontal scrolling and the tab bar respects the safe-area inset

#### Scenario: Keyboard navigation
- **WHEN** a user navigates with the Tab key
- **THEN** a skip link comes first and every interactive element shows a focus ring

#### Scenario: Reduced motion
- **WHEN** the user prefers reduced motion
- **THEN** transitions are disabled

### Requirement: Installable app
The system SHALL provide a web app manifest with icons and a share target, and SHALL NOT register a service worker.

#### Scenario: Install on iPhone
- **WHEN** the user adds the app to the home screen
- **THEN** it starts in standalone mode at `/` with the app icon

### Requirement: Configuration is validated
The system SHALL validate required environment variables at startup and SHALL NOT fall back to placeholder keys.

#### Scenario: Missing Supabase key
- **WHEN** `PUBLIC_SUPABASE_PUBLISHABLE_KEY` is not set
- **THEN** the build or server start fails with a clear message
