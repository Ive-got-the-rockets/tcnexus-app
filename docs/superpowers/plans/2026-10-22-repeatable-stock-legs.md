# Repeatable Stock legs implementation

Approved design: `TC Lens Stuff/trade-data-mockup.html`.

- [x] Replace asset dropdown with the Stock/Crypto toggle and an empty manual ticker.
- [x] Gate first and repeat add buttons using stock ticker syntax; leave Crypto creation deferred.
- [x] Render empty new editors and independent stock/options sections, with repeat controls following each final row.
- [x] Persist each stock row in `stockLegs`, migrate older single stock values, and prevent deleted rows from returning.
- [x] Preserve option actions, quantities, strikes, expiries and premiums and the styled date picker.
- [x] Verify actual local WordPress metadata save/reopen using an isolated test draft with cleanup.
- [x] Verify the production outgoing prompt retains the entire stock/options context; generate readable example files.
- [x] Run frontend checks and build; package the plugin with matching source files.

Results: UI behavior and PHP form/database checks pass. Frontend: 70 unit tests and 43 contracts pass; build passes with a bundle-size warning. Plugin suite: 28 passing checks and the two previously known guest-label failures. No live upload or remote-app operation was performed. Visual checks in an authenticated WordPress browser and confirmation of remote `stockLegs` interpretation remain pending.
