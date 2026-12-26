# Play Store ASO: BasicNotes 4.0

Listing text lives in `fastlane/metadata/android/<locale>/`. This file explains the choices.

## Positioning

4.0 is a to-do list and a notebook in one: each task has a long note, photos and steps. Streaks and privacy (offline, no account, no ads) set it apart from cloud to-do apps.

## Fields

| Field | Limit | EN | TR |
|---|---|---|---|
| Title | 30 | `BasicNotes: To-Do List & Notes` (30) | `BasicNotes: Not, Yapılacaklar` (29) |
| Short description | 80 | 74 | 78 |
| Full description | 4000 | about 1.4k | about 1.5k |
| Release notes | 500 | `changelogs/5.txt` | `changelogs/5.txt` |

Google Play has no keyword field; search uses the title, short and full description.

- **Title:** 3.x used "Streaks" and "Seri", which describe a feature rather than what people search for. 4.0 names the two product categories instead.
- **Keywords in the text (EN):** to-do list, notes, checklist, tasks, due date, photos, shopping list, meeting notes, streak, daily goal, offline, no ads.
- **Keywords in the text (TR):** yapılacaklar listesi, not defteri, görev, kontrol listesi, alışveriş listesi, ders notu, fotoğraflı not, günlük seri, günlük hedef, çevrimdışı, reklamsız.
- **Not promised:** reminders, backup and sync, because the app does not have them.
- Google's metadata policy: no ranking or price claims, no keyword lists, no call to action on pictures.

## Pictures

Phone screenshots, 1080x1920 (9:16, the ratio Play asks for) with a short headline, five per language, in this order: home, task page, search, progress, dark home. All sample content and photos are made up for the listing. Feature graphic: 1024x500, source in `feature-graphic/`.

## After release

Compare store listing conversion for the 28 days before and after. Later title tests go one at a time through Play Console store listing experiments.
