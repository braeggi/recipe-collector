## ADDED Requirements

### Requirement: Import a recipe from a URL
The system SHALL extract a structured recipe from a website, YouTube or TikTok URL with AI and SHALL save it directly as a private recipe owned by the user.

#### Scenario: Successful website import
- **WHEN** a signed-in user submits a recipe website URL on `/recipes/new`
- **THEN** the page shows progress until extraction finishes
- **AND** the recipe is saved with visibility `private`
- **AND** the user is redirected to `/recipes/<id>` with the notice "Als privat gespeichert"

#### Scenario: Video without recipe in description
- **WHEN** the YouTube description or TikTok caption does not contain a recipe
- **THEN** no recipe is saved and no quota is consumed
- **AND** the page explains that the full recipe link from the description or bio should be used

#### Scenario: Page is not a recipe
- **WHEN** the AI finds no ingredients in the content
- **THEN** the error `NOT_A_RECIPE` is shown and one import of the quota is consumed

#### Scenario: Amounts are not invented
- **WHEN** the source lists "etwas Salz" without a quantity
- **THEN** the ingredient is saved with name `Salz` and amount `null`

### Requirement: Daily import quota
The system SHALL limit each user to 10 imports per rolling 24 hours, counting every import that reaches the AI call, enforced atomically in the database, and SHALL show the remaining quota on the import page.

#### Scenario: Quota shown
- **WHEN** a user with 3 imports in the last 24 hours opens `/recipes/new`
- **THEN** the page shows "Heute noch 7 von 10 Importen"

#### Scenario: Quota exhausted
- **WHEN** a user with 10 imports in the last 24 hours submits a URL
- **THEN** the import is refused with `QUOTA_EXCEEDED` and the submit button is disabled

### Requirement: Safe fetching of user-supplied URLs
The system SHALL only fetch `http` and `https` URLs that resolve to public addresses, SHALL re-check every redirect, and SHALL abort after 10 seconds or 3 MB.

#### Scenario: Internal address rejected
- **WHEN** a user submits `http://169.254.169.254/latest/meta-data`
- **THEN** no request is made and the error `INVALID_URL` is shown

#### Scenario: Redirect to private network
- **WHEN** a public URL redirects to `http://127.0.0.1/`
- **THEN** the fetch is aborted with `FETCH_FAILED`

### Requirement: Prefill from share
The system SHALL prefill the URL field from the `url` or `text` query parameter so that the installed app can be a share target.

#### Scenario: Shared from Android
- **WHEN** `/recipes/new?text=Look%20https%3A%2F%2Fexample.com%2Fpasta` is opened
- **THEN** the URL field contains `https://example.com/pasta`

### Requirement: Nutrition from the source only
The system SHALL store nutrition values per serving (energy, protein, fat, carbohydrates) only when the source provides them as schema.org `NutritionInformation`, and SHALL NOT estimate missing values.

#### Scenario: Website with nutrition data
- **WHEN** the recipe JSON-LD contains `calories: "230 kcal"` and `proteinContent: "7 g"`
- **THEN** the recipe page shows "Nährwerte pro Person: Energie 230 kcal · Eiweiss 7 g"

#### Scenario: Source without nutrition data
- **WHEN** a YouTube video or a website without `nutrition` is imported
- **THEN** no nutrition values are stored and the line is not shown
