# TC Lens message save regression

Report: an LLM message with a start time disappeared after Save Course in “From Market 0 to top gun”. The selected local course editor is course 93. Simple valid LLM saves reproduce successfully; the original disappearing message content/time was not recovered.

Confirmed defect: `addTimelineEvent` removed the template marker but failed to add `data-tc-lens-event`. New rows were excluded from time validation. Incomplete or malformed rows could then be silently discarded by normalization while the rest of the course reported a successful save.

- [x] Reproduce the missing marker with the actual PHP-rendered form and actual course-builder script.
- [x] Mark new rows as timeline events and validate LLM content as well as times.
- [x] Reject invalid submitted messages on the server before changing course/lesson data.
- [x] Use the main script's modification time in its asset version so browsers receive the fix.
- [x] Test actual Save Course, preservation of existing messages after a rejected save, and browser FormData contents using isolated drafts.

Checks pass: valid messages survive full course save at 00:00 and 00:30; missing time/content blocks browser submission; invalid server input leaves saved messages untouched; existing trade behavior and lesson contracts pass. No changes were made to the user's open, unsaved course form. The original report still needs user confirmation with this fix loaded.
