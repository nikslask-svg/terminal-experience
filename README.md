# Returns Desk

Desktop εφαρμογή (Electron) για την παρακολούθηση επιστροφών terminals και καρτών: board ανά status, λίστα, αρχείο με tabs ανά έτος/μήνα, μαζικές ενέργειες, επικόλληση από Excel, ιστορικό ανά εγγραφή.

> Το repo περιέχει **μόνο fictional demo δεδομένα** (80 ανοιχτές + 2.500 αρχειοθετημένες εγγραφές). Δεν υπάρχουν πραγματικοί πελάτες. Για να αλλάξεις τα δεδομένα δες την ενότητα "Δεδομένα".

## Web έκδοση (GitHub Pages)
Ο φάκελος `docs/` είναι η ίδια εφαρμογή ως στατική σελίδα. Στο GitHub: Settings → Pages → Source: branch `main`, folder `/docs`.
Τα δεδομένα αποθηκεύονται **στον browser του κάθε χρήστη** (localStorage), δεν μοιράζονται. Στο κάτω μέρος της σελίδας υπάρχουν Backup / Επαναφορά.
Τοπική δοκιμή: `cd docs && python3 -m http.server 8000`.

## Εκκίνηση (desktop)
```
npm install
npm start
```

## Build
```
npm run dist:win     # Windows zip (dist/)
npm run dist:mac     # Mac dmg (τρέξε το σε Mac)
npm run dist:linux   # AppImage
```

## Δεδομένα
- Η πρώτη εκκίνηση φτιάχνει το `Documents/Returns Desk/returns-data.json` από το `seed/returns-seed.json`.
- Το αρχείο (`src/archive.json`) είναι read-only και ενσωματώνεται στην εφαρμογή. Μορφή: πίνακας από πίνακες `[country, arrivedAt, orderNo, model, serial, merchant, vat, reason, status, case, reset, box, voucher, shippedAt, comments, other, source, check]`.
- Νέα demo δεδομένα: `python3 scripts/make-dummy-data.py`.
- Κοινή χρήση στην ομάδα: Αρχείο → "Επιλογή φακέλου δεδομένων…" και διάλεξε φάκελο σε κοινόχρηστο drive. Οι αλλαγές συγχρονίζονται σε 1-2 δευτερόλεπτα.
- Αντίγραφο ασφαλείας: Αρχείο → "Αντίγραφο ασφαλείας…".
- Να μην ανεβάζονται στο repo πραγματικά δεδομένα πελατών.

## Δομή
- `main.js`: παράθυρο, αποθήκευση σε αρχείο JSON, μενού, συγχρονισμός φακέλου.
- `preload.js`: ασφαλής γέφυρα προς το παράθυρο.
- `src/shim.js`: συνδέει τη σελίδα με την τοπική αποθήκευση.
- `src/index.html`: όλο το UI (HTML, CSS, JS σε ένα αρχείο).

## Περιορισμοί
- Αν δύο άτομα αποθηκεύσουν ταυτόχρονα σε κοινόχρηστο φάκελο, μία αλλαγή μπορεί να χαθεί. Για μεγάλες ομάδες χρειάζεται κεντρική βάση.
- Οι γραμματοσειρές φορτώνονται από το Google Fonts. Χωρίς internet χρησιμοποιούνται οι γραμματοσειρές του συστήματος.
- Η εφαρμογή δεν είναι υπογεγραμμένη (προειδοποίηση SmartScreen στα Windows).
