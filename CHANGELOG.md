# Changelog

All notable changes to BasicNotes are documented here.

## [4.0.0] — 2026-12-26

### Added
- Every task has its own page: long note, up to 10 photos, checklist steps, due date.
- Home groups tasks into Overdue, Today, Upcoming, No date and Completed, with rings for the last seven days.
- Search over titles, notes and steps, with filters.
- Light and dark theme, following the system by default.
- Undo after deleting, and a Deleted screen that keeps tasks for 30 days.

### Changed
- Tasks are stored in SQLite and photos as files, so long text and pictures are kept reliably. Progress stays in MMKV.
- Tasks from earlier versions are moved on first launch and checked after writing. The old copy is kept; records that cannot be read are listed under "Unreadable records" instead of being dropped.
- Text is saved while typing.

### Removed
- Unused `VIBRATE` and `RECEIVE_BOOT_COMPLETED` permissions.

## [3.0.1] — 2026-06-13

### Added — Progress & Gamification
- 🔥 **Daily streak** — complete at least one task a day to keep the chain alive (forgiving rule).
- 🎯 **Daily goal ring** — set a target; the header ring fills as you finish tasks. Hitting it earns a "perfect day" bonus.
- ⭐ **XP & levels** — every completed task earns XP (+5 for important tasks); level up over time.
- 🏆 **Achievement badges** — 8 unlockable milestones (first task, 7- and 30-day streaks, 100/500 completed, level 5, busy day…).
- 📊 **Stats screen** — current & best streak, level/XP progress, and a last-7-days completion chart.

### Changed
- Reworked home header: streak chip, level badge, daily-goal ring, and a stats shortcut.

### Notes
- All progress is stored on-device (MMKV). No account, no tracking, no network.
- Streaks and stats start fresh on this version — past completions are not backfilled (no historical timestamps existed).
