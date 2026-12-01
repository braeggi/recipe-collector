## ADDED Requirements

### Requirement: Recipe visibility
The system SHALL store a visibility of `private`, `friends` or `public` per recipe and SHALL enforce read access with Postgres RLS without using a service-role key.

#### Scenario: Stranger opens a private recipe
- **WHEN** a signed-in user who is not the owner requests `/recipes/<id>` of a private recipe
- **THEN** the page responds with 404

#### Scenario: Friend opens a friends recipe
- **WHEN** an accepted friend of the owner requests a recipe with visibility `friends`
- **THEN** the recipe is shown

#### Scenario: Owner changes visibility
- **WHEN** the owner selects `Öffentlich` on the detail page and submits
- **THEN** the visibility is saved and the page shows the new state

### Requirement: Recipe library with search and filters
The system SHALL list all recipes the user can read on `/recipes`, filtered on the server by scope, search text, maximum total time and tag through query parameters, newest first, 24 per page.

#### Scenario: Search by ingredient
- **WHEN** the user searches for `zucchini`
- **THEN** recipes with an ingredient named Zucchini are listed, regardless of case

#### Scenario: Filter state in URL
- **WHEN** the user selects scope `Meine` and time `≤ 30 min`
- **THEN** the URL contains `scope=mine&time=30` and a reload shows the same result

#### Scenario: Empty library
- **WHEN** a user without any readable recipes opens `/recipes`
- **THEN** an empty state with a link to `/recipes/new` is shown

#### Scenario: No search results
- **WHEN** a search returns no recipes
- **THEN** the page shows "Nichts gefunden" and a link that resets all filters

### Requirement: Recipe detail with servings scaling
The system SHALL show title, image, times, difficulty, source link, ingredients and steps, and SHALL scale ingredient amounts to the chosen number of servings.

#### Scenario: Double the servings
- **WHEN** a recipe for 4 servings with `200 g Mehl` is set to 8 servings
- **THEN** the ingredient shows `400 g Mehl`

#### Scenario: Ingredient without amount
- **WHEN** an ingredient has no amount, for example `Salz`
- **THEN** it is shown without a number at every serving count

### Requirement: Delete a recipe
The system SHALL let the owner delete a recipe after a confirmation dialog.

#### Scenario: Owner deletes
- **WHEN** the owner confirms deletion
- **THEN** the recipe is removed and the user is redirected to `/recipes` with a notice
