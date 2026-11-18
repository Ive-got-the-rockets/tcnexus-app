# TC Lens scheduled automatic opening

Goal: automatically open the existing embedded panel during normal playback at scheduled cues.

- [x] Track cue crossings independently from panel visibility; handle each cue once per lesson load.
- [x] Keep manual close effective until the next unhandled cue, skip seeked-over cues, and respect an existing popup.
- [x] Pass the crossed interval into bridge opening so fractional time updates do not drop an LLM cue.
- [x] Synchronize the player's TC Lens button state when opening programmatically.
- [x] Add scheduler and bridge regression tests; run all frontend checks and build.

Validation: 77 unit tests and 43 contracts pass. Frontend build passes with its bundle-size warning. Remote sign-in and app response remain external prerequisites. No live deployment performed.
