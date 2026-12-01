## ADDED Requirements

### Requirement: Short-lived Bring! links
The system SHALL create a Bring! link valid for 24 hours when a user sends a `friends` or `private` recipe to Bring!, and SHALL render `/r/<token>` for anyone with a valid token, including anonymous clients.

#### Scenario: Anonymous access with valid token
- **WHEN** an anonymous client requests `/r/<token>` within 24 hours of its creation
- **THEN** the recipe is rendered read-only with `noindex` and `no-store` headers

#### Scenario: Expired or unknown token
- **WHEN** a client requests `/r/<token>` after 24 hours, or with an unknown token
- **THEN** the response is 404

#### Scenario: Link only for readers
- **WHEN** a user requests a Bring! link for a recipe they cannot read
- **THEN** no link is created and the response is 404

#### Scenario: Public recipe needs no token
- **WHEN** a user sends a `public` recipe to Bring!
- **THEN** the deeplink uses `<origin>/recipes/<id>` and no Bring! link is created

### Requirement: Send ingredients to Bring!
The system SHALL send the user to the Bring! deeplink through a form post to `/recipes/<id>/bring` with the base servings and the selected servings.

#### Scenario: Import with scaled servings
- **WHEN** the user sets 6 servings on a private 4-serving recipe and taps "Zu Bring! hinzufügen"
- **THEN** the response redirects with 303 to `https://api.getbring.com/rest/bringrecipes/deeplink` with `url=<origin>/r/<token>`, `baseQuantity=4` and `requestedQuantity=6`

#### Scenario: Without JavaScript
- **WHEN** JavaScript is disabled and the user taps the Bring! button
- **THEN** the deeplink uses the base servings for both quantities

### Requirement: Schema.org Recipe JSON-LD
The system SHALL embed schema.org `Recipe` JSON-LD on `/r/<token>` and on public recipe detail pages, with ingredients as strings and steps as `HowToStep`.

#### Scenario: Ingredient formatting
- **WHEN** an ingredient has amount 200, unit `g`, name `Mehl` and note `gesiebt`
- **THEN** `recipeIngredient` contains `200 g Mehl (gesiebt)`

#### Scenario: Ingredient without amount
- **WHEN** an ingredient has no amount and the name `Salz`
- **THEN** `recipeIngredient` contains `Salz`
