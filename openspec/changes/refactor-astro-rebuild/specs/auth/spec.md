## ADDED Requirements

### Requirement: Sign-in with Google and magic link
The system SHALL let users sign in with Google OAuth or with an email magic link, and SHALL keep the session in HTTP cookies managed by `@supabase/ssr`.

#### Scenario: Google sign-in
- **WHEN** a user chooses "Mit Google anmelden" and completes the Google consent
- **THEN** `/auth/callback` exchanges the code for a session
- **AND** the user is redirected to the `redirect` parameter or `/recipes`

#### Scenario: Magic link sign-in
- **WHEN** a user submits a valid email on `/login`
- **THEN** the page confirms that a link was sent
- **AND** opening the link verifies the token on `/auth/confirm` and redirects to `/recipes`

#### Scenario: Invalid or expired link
- **WHEN** `/auth/confirm` receives an invalid or expired token
- **THEN** the user lands on `/login` with an error notice and can request a new link

### Requirement: Protected routes
The system SHALL resolve the user on every request in middleware with `auth.getUser()` and SHALL redirect unauthenticated requests for protected routes to `/login?redirect=<path>`.

#### Scenario: Anonymous user opens the library
- **WHEN** an anonymous user requests `/recipes`
- **THEN** the response redirects to `/login?redirect=/recipes`

#### Scenario: Open redirect is prevented
- **WHEN** the `redirect` parameter points to another origin
- **THEN** the system redirects to `/recipes` instead

### Requirement: Profile creation
The system SHALL create a profile row for every new auth user with a display name and avatar from OAuth metadata, or the email local part as fallback.

#### Scenario: First magic link login
- **WHEN** a new user signs in with `anna@example.com` via magic link
- **THEN** a profile exists with display name `anna`

### Requirement: Sign-out
The system SHALL sign the user out through a POST request and clear the session cookies.

#### Scenario: User signs out
- **WHEN** the user submits the sign-out form
- **THEN** the session cookies are removed and the user is redirected to `/`
