## ADDED Requirements

### Requirement: Friend requests by email
The system SHALL let a user send a friend request to another registered user by exact email address, using a database function and without listing users.

#### Scenario: Request sent
- **WHEN** the user submits the email of a registered user who is not yet connected
- **THEN** a pending request is created and the page shows "Anfrage gesendet"

#### Scenario: Unknown email
- **WHEN** no user has that email
- **THEN** the page shows "Kein Konto mit dieser E-Mail-Adresse gefunden"

#### Scenario: Own email or existing connection
- **WHEN** the user enters the own email, or a request or friendship already exists
- **THEN** no row is created and a matching notice is shown

### Requirement: Respond to and manage friendships
The system SHALL let the addressee accept or decline a request, the requester withdraw it, and either party remove an accepted friendship. Declining, withdrawing and removing delete the row.

#### Scenario: Accept
- **WHEN** the addressee accepts a request
- **THEN** both users see each other in the friend list and can read each other's `friends` recipes

#### Scenario: Remove friend
- **WHEN** a user removes a friend after confirmation
- **THEN** neither user can read the other's `friends` recipes anymore

### Requirement: Works without JavaScript
The system SHALL implement all friend actions as HTML forms posting to server actions.

#### Scenario: JavaScript disabled
- **WHEN** JavaScript is disabled and the user accepts a request
- **THEN** the request is accepted and the page reloads with the updated lists
