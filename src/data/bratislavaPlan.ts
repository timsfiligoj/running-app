import { TrainingPlan } from '../types';

// ============================================================
// Bratislava maraton — 28.12.2026 → 11.4.2027, 15 tednov, tekma Ned 11.4.2027
//
// Tek: plan Bena Piškurja (Ljubljana, december 2026), 936 km v 15 tednih.
// Cilj 42 km v 3:16:55 → MP 4:40/km.
//  - 5 tekov na teden: Tor intervali, Sre + Čet kros, Pet prag/tempo, Ned dolgi.
//    Pon in Sob prosto. Lažji tedni: T4, T8, T12.
//  - Pri intervalih, podanih v sekundah, je v oklepaju dopisan tempo v min/km.
//  - "Stopnjevani tek" = strides (~80–100 m postopoma do hitro).
//
// Benova legenda:
//  - Aerobni osnovni tek 5:00–5:20 (kapilare + vzdržljivost)
//  - Regeneracijski tek 5:25–5:45
//  - Laktatni prag (LT) 4:15–4:25
//  - Intervali 3:35–4:05
//  - Tekmovalni tempo 4:35–4:40
//  - Progresiven tek: 5:25 → 4:35
//  - Spreminjanje hitrosti: 1 km @ 4:30 / 1 km @ 5:20
//
// Moč (Jakob Cigale, dogovor 24.11.) kot ločene seje (Day.extra):
//  - T1–T6: 3× na teden — Tor, Čet, Sob.
//  - T7–T11: 2× na teden — Tor, Čet.
//  - T12–T13: 1× na teden (Tor), manj ponovitev.
//  - Zadnja lahka moč Čet 1.4. (10 dni pred tekmo).
//  - Benove "vaje za moč" ob srednem krosu so Core.
//  - Stopnjevanje: vsak teden +2 ponovitvi; pri 12 nazaj na 8 in breme
//    največ +5 kg. Plyo po občutku. Tek ima prednost.
// ============================================================

export const bratislavaPlan: TrainingPlan = {
  id: 'bratislava-maraton-2027',
  name: 'Bratislava maraton (3:16:55)',
  raceDate: '2027-04-11',
  raceLocation: 'Bratislava, Slovaška',
  targetPace: '4:40',
  athlete: 'Tim Šfiligoj',
  goal: 'Maraton 3:16:55 (4:40/km) po planu Bena Piškurja: 5 tekov na teden, prag v petek, dolgi tek z MP v nedeljo.',
  weeks: [
    {
      week: 1,
      title: '28. dec – 3. jan',
      phase: 'TEDEN 1: ZAČETEK BLOKA',
      focus: 'Ritem 5 tekov na teden. Moč 3× na teden (Tor, Čet, Sob). ~56 km',
      startDate: '2026-12-28',
      days: [
        { day: 'Pon', type: 'rest', workout: 'Odmor.' },
        { day: 'Tor', type: 'intervals', workout: 'Ogrevanje 3 km, raztezne vaje, 6× stopnjevani tek. 10× 200 m v 42–44" (≈ 3:30–3:40/km), odmor 50". Iztek.', extra: [{ type: 'strength', workout: 'Legs + Core.' }] },
        { day: 'Sre', type: 'easy', workout: 'Kros 10 km po razgibanem terenu (5:00–5:20), raztezne vaje.', extra: [{ type: 'strength', workout: 'Core.' }] },
        { day: 'Čet', type: 'easy', workout: 'Kros 10 km po razgibanem terenu (5:00–5:20), raztezne vaje, 6× stopnjevani tek.', extra: [{ type: 'strength', workout: 'Legs + Core.' }] },
        { day: 'Pet', type: 'tempo', workout: 'Kros 12 km: 8 km počasi (5:25–5:45) + 4 km hitreje (4:35–4:40). Raztezne vaje.' },
        { day: 'Sob', type: 'strength', workout: 'Legs + Core.' },
        { day: 'Ned', type: 'long', workout: 'Kros 16 km po razgibanem terenu (5:00–5:20), raztezne vaje, 6× stopnjevani tek.' },
      ],
    },
    {
      week: 2,
      title: '4. jan – 10. jan',
      phase: 'TEDEN 2: PRVI PRAG',
      focus: 'Prvi tek na laktatnem pragu (6 km @ 4:20–4:25). Plyo od tega tedna, po občutku. ~60 km',
      startDate: '2027-01-04',
      days: [
        { day: 'Pon', type: 'rest', workout: 'Odmor.' },
        { day: 'Tor', type: 'intervals', workout: 'Ogrevanje 3 km, raztezne vaje, 6× stopnjevani tek. 12× 200 m v 42–44" (≈ 3:30–3:40/km), odmor 50". Iztek.', extra: [{ type: 'strength', workout: 'Legs + Plyo + Core.' }] },
        { day: 'Sre', type: 'easy', workout: 'Kros 12 km po razgibanem terenu (5:00–5:20), raztezne vaje.', extra: [{ type: 'strength', workout: 'Core.' }] },
        { day: 'Čet', type: 'easy', workout: 'Kros 10 km po razgibanem terenu (5:00–5:20), raztezne vaje, 6× stopnjevani tek.', extra: [{ type: 'strength', workout: 'Legs + Core.' }] },
        { day: 'Pet', type: 'tempo', workout: 'Ogrevanje 3 km, raztezne vaje, 6× stopnjevanja. 6 km @ 4:20–4:25. Iztek.' },
        { day: 'Sob', type: 'strength', workout: 'Legs + Core.' },
        { day: 'Ned', type: 'long', workout: 'Kros 18 km po razgibanem terenu (5:00–5:20), raztezne vaje, 6× stopnjevani tek.' },
      ],
    },
    {
      week: 3,
      title: '11. jan – 17. jan',
      phase: 'TEDEN 3: PRVI MP V DOLGEM',
      focus: 'Prag v kosih, dolgi tek 20 km z zadnjimi 4 km na MP. ~63 km',
      startDate: '2027-01-11',
      days: [
        { day: 'Pon', type: 'rest', workout: 'Odmor.' },
        { day: 'Tor', type: 'intervals', workout: 'Ogrevanje 3 km, raztezne vaje, 6× stopnjevani tek. 8× 400 m v 86–90" (≈ 3:35–3:45/km), odmor 1 min. Iztek.', extra: [{ type: 'strength', workout: 'Legs + Plyo + Core.' }] },
        { day: 'Sre', type: 'easy', workout: 'Kros 12 km po razgibanem terenu (5:00–5:20), raztezne vaje.', extra: [{ type: 'strength', workout: 'Core.' }] },
        { day: 'Čet', type: 'easy', workout: 'Kros 10 km po razgibanem terenu (5:00–5:20), raztezne vaje, 6× stopnjevani tek.', extra: [{ type: 'strength', workout: 'Legs + Core.' }] },
        { day: 'Pet', type: 'tempo', workout: 'Ogrevanje 3 km, raztezne vaje, 6× stopnjevanja. 4× 2.000 m @ 4:20–4:25, odmor 2:30 min. Iztek.' },
        { day: 'Sob', type: 'strength', workout: 'Legs + Core.' },
        { day: 'Ned', type: 'long', workout: 'Kros 20 km po ravnem: 5:00–5:20, zadnjih 4 km @ 4:35–4:40. Raztezne vaje, 6× stopnjevani tek.' },
      ],
    },
    {
      week: 4,
      title: '18. jan – 24. jan',
      phase: 'TEDEN 4: LAŽJI TEDEN',
      focus: 'Manj kilometrov, kratek prag 4 km. ~46 km',
      startDate: '2027-01-18',
      days: [
        { day: 'Pon', type: 'rest', workout: 'Odmor.' },
        { day: 'Tor', type: 'intervals', workout: 'Ogrevanje 3 km, raztezne vaje, 6× stopnjevani tek. 10× 400 m v 86–90" (≈ 3:35–3:45/km), odmor 1 min. Iztek.', extra: [{ type: 'strength', workout: 'Legs + Plyo + Core.' }] },
        { day: 'Sre', type: 'easy', workout: 'Kros 6 km po ravnem (5:00–5:20), raztezne vaje, 6× stopnjevani tek.' },
        { day: 'Čet', type: 'easy', workout: 'Kros 8 km po ravnem (5:00–5:20), raztezne vaje, 6× stopnjevani tek.', extra: [{ type: 'strength', workout: 'Legs + Core.' }] },
        { day: 'Pet', type: 'tempo', workout: 'Ogrevanje 3 km, raztezne vaje, 6× stopnjevanja. 4 km @ 4:15–4:20. Iztek.' },
        { day: 'Sob', type: 'strength', workout: 'Legs + Core.' },
        { day: 'Ned', type: 'long', workout: 'Kros 14 km po ravnem (5:00–5:20), raztezne vaje, 6× stopnjevani tek.' },
      ],
    },
    {
      week: 5,
      title: '25. jan – 31. jan',
      phase: 'TEDEN 5: 8 KM MP',
      focus: 'Spreminjanje hitrosti v torek, 8 km na MP v petek, dolgi 22 km. ~66 km',
      startDate: '2027-01-25',
      days: [
        { day: 'Pon', type: 'rest', workout: 'Odmor.' },
        { day: 'Tor', type: 'intervals', workout: 'Ogrevanje 3 km, 6× stopnjevani tek. 8 km spreminjanje hitrosti: 1 km @ 4:30 / 1 km @ 5:20. Iztek.', extra: [{ type: 'strength', workout: 'Legs + Plyo + Core.' }] },
        { day: 'Sre', type: 'easy', workout: 'Kros 12 km po razgibanem terenu (5:00–5:20), raztezne vaje.', extra: [{ type: 'strength', workout: 'Core.' }] },
        { day: 'Čet', type: 'easy', workout: 'Kros 10 km po razgibanem terenu (5:00–5:20), raztezne vaje, 6× stopnjevani tek.', extra: [{ type: 'strength', workout: 'Legs + Core.' }] },
        { day: 'Pet', type: 'tempo', workout: 'Kros 14 km po ravnem: 6 km počasi (5:25–5:45) + 8 km @ 4:35–4:40. Raztezne vaje.' },
        { day: 'Sob', type: 'strength', workout: 'Legs + Core.' },
        { day: 'Ned', type: 'long', workout: 'Kros 22 km po razgibanem terenu (5:00–5:20), raztezne vaje, 6× stopnjevani tek.' },
      ],
    },
    {
      week: 6,
      title: '1. feb – 7. feb',
      phase: 'TEDEN 6: DOLGI 24 KM',
      focus: 'Dolgi tek 24 km z zadnjimi 6 km na MP. Zadnji teden moči 3×. ~70 km',
      startDate: '2027-02-01',
      days: [
        { day: 'Pon', type: 'rest', workout: 'Odmor.' },
        { day: 'Tor', type: 'intervals', workout: 'Ogrevanje 3 km, raztezne vaje, 6× stopnjevani tek. 8× 600 m v 2:18–2:22 (≈ 3:50–3:57/km), odmor 1:30 min. Iztek.', extra: [{ type: 'strength', workout: 'Legs + Plyo + Core.' }] },
        { day: 'Sre', type: 'easy', workout: 'Kros 14 km po razgibanem terenu (5:00–5:20), raztezne vaje.', extra: [{ type: 'strength', workout: 'Core.' }] },
        { day: 'Čet', type: 'easy', workout: 'Kros 10 km po razgibanem terenu (5:00–5:20), raztezne vaje, 6× stopnjevani tek.', extra: [{ type: 'strength', workout: 'Legs + Core.' }] },
        { day: 'Pet', type: 'tempo', workout: 'Ogrevanje 3 km, raztezne vaje. 2× 4 km @ 4:15–4:20, odmor 3 min. Iztek.' },
        { day: 'Sob', type: 'strength', workout: 'Legs + Core.' },
        { day: 'Ned', type: 'long', workout: 'Kros 24 km po ravnem: 5:00–5:20, zadnjih 6 km @ 4:35–4:40. Raztezne vaje, 6× stopnjevani tek.' },
      ],
    },
    {
      week: 7,
      title: '8. feb – 14. feb',
      phase: 'TEDEN 7: DOLGI 26 KM',
      focus: 'Prag 3× 3 km, dolgi 26 km po razgibanem. Moč od zdaj 2× na teden (Tor, Čet). ~73 km',
      startDate: '2027-02-08',
      days: [
        { day: 'Pon', type: 'rest', workout: 'Odmor.' },
        { day: 'Tor', type: 'intervals', workout: 'Ogrevanje 3 km, raztezne vaje, 6× stopnjevani tek. 6× 800 m v 3:05–3:10 (≈ 3:51–3:58/km), odmor 2 min. Iztek.', extra: [{ type: 'strength', workout: 'Legs + Plyo + Core.' }] },
        { day: 'Sre', type: 'easy', workout: 'Kros 14 km po razgibanem terenu (5:00–5:20), raztezne vaje.', extra: [{ type: 'strength', workout: 'Core.' }] },
        { day: 'Čet', type: 'easy', workout: 'Kros 10 km po razgibanem terenu (5:00–5:20), raztezne vaje, 6× stopnjevani tek.', extra: [{ type: 'strength', workout: 'Legs + Core.' }] },
        { day: 'Pet', type: 'tempo', workout: 'Ogrevanje 3 km, raztezne vaje, 6× stopnjevanja. 3× 3.000 m @ 4:15–4:25, odmor 3 min. Iztek.' },
        { day: 'Sob', type: 'rest', workout: 'Odmor.' },
        { day: 'Ned', type: 'long', workout: 'Kros 26 km po razgibanem terenu (5:00–5:20), raztezne vaje, 6× stopnjevani tek.' },
      ],
    },
    {
      week: 8,
      title: '15. feb – 21. feb',
      phase: 'TEDEN 8: LAŽJI TEDEN / TEST 8 KM',
      focus: 'Lažji teden. V nedeljo 14 km lahko ali TEST 8.000 m. ~46 km',
      startDate: '2027-02-15',
      days: [
        { day: 'Pon', type: 'rest', workout: 'Odmor.' },
        { day: 'Tor', type: 'intervals', workout: 'Ogrevanje 3 km, raztezne vaje, 6× stopnjevani tek. 3× 800 m v 3:05–3:10 (≈ 3:51–3:58/km), odmor 2 min + 3× 200 m v 42" (≈ 3:30/km), odmor 50". Iztek.', extra: [{ type: 'strength', workout: 'Legs + Plyo + Core.' }] },
        { day: 'Sre', type: 'easy', workout: 'Kros 6 km po ravnem (5:00–5:20), raztezne vaje, 6× stopnjevani tek.' },
        { day: 'Čet', type: 'easy', workout: 'Kros 10 km po ravnem (5:00–5:20), raztezne vaje, 6× stopnjevani tek.', extra: [{ type: 'strength', workout: 'Legs + Core (lažje).' }] },
        { day: 'Pet', type: 'tempo', workout: 'Ogrevanje 3 km, raztezne vaje, 6× stopnjevanja. 4 km @ 4:15–4:20. Iztek.' },
        { day: 'Sob', type: 'rest', workout: 'Odmor.' },
        { day: 'Ned', type: 'long', workout: 'Kros 14 km po ravnem (5:00–5:20), raztezne vaje, 6× stopnjevani tek — ALI 🔑 TEST 8.000 m.' },
      ],
    },
    {
      week: 9,
      title: '22. feb – 28. feb',
      phase: 'TEDEN 9: DOLGI 26 KM Z 8 KM MP',
      focus: '8× 800 m, prag 4× 2 km @ 4:10–4:15, dolgi 26 km z zadnjimi 8 km na MP. ~70 km',
      startDate: '2027-02-22',
      days: [
        { day: 'Pon', type: 'rest', workout: 'Odmor.' },
        { day: 'Tor', type: 'intervals', workout: 'Ogrevanje 3 km, raztezne vaje, 6× stopnjevani tek. 8× 800 m v 3:05–3:10 (≈ 3:51–3:58/km), odmor 2 min. Iztek.', extra: [{ type: 'strength', workout: 'Legs + Plyo + Core.' }] },
        { day: 'Sre', type: 'easy', workout: 'Kros 12 km po razgibanem terenu (5:00–5:20), raztezne vaje.', extra: [{ type: 'strength', workout: 'Core.' }] },
        { day: 'Čet', type: 'easy', workout: 'Kros 10 km po razgibanem terenu (5:00–5:20), raztezne vaje, 6× stopnjevani tek.', extra: [{ type: 'strength', workout: 'Legs + Core.' }] },
        { day: 'Pet', type: 'tempo', workout: 'Ogrevanje 3 km, raztezne vaje, 6× stopnjevanja. 4× 2.000 m @ 4:10–4:15, odmor 2:30 min. Iztek.' },
        { day: 'Sob', type: 'rest', workout: 'Odmor.' },
        { day: 'Ned', type: 'long', workout: 'Kros 26 km po ravnem: 5:00–5:20, zadnjih 8 km @ 4:35–4:40. Raztezne vaje, 6× stopnjevani tek. Geli kot na tekmi.' },
      ],
    },
    {
      week: 10,
      title: '1. mar – 7. mar',
      phase: 'TEDEN 10: 10 KM MP + DOLGI 28',
      focus: '10 km na MP v petek, najdaljši lahki dolgi tek 28 km. ~74 km',
      startDate: '2027-03-01',
      days: [
        { day: 'Pon', type: 'rest', workout: 'Odmor.' },
        { day: 'Tor', type: 'intervals', workout: 'Ogrevanje 3 km, raztezne vaje, 6× stopnjevani tek. 4× 1.000 m v 3:50–4:00 (= 3:50–4:00/km), odmor 2:30 min + 4× 200 m v 42" (≈ 3:30/km), odmor 50". Iztek.', extra: [{ type: 'strength', workout: 'Legs + Plyo + Core.' }] },
        { day: 'Sre', type: 'easy', workout: 'Kros 12 km po ravnem (5:00–5:20), raztezne vaje.', extra: [{ type: 'strength', workout: 'Core.' }] },
        { day: 'Čet', type: 'easy', workout: 'Kros 10 km po razgibanem terenu (5:00–5:20), raztezne vaje, 6× stopnjevani tek.', extra: [{ type: 'strength', workout: 'Legs + Core.' }] },
        { day: 'Pet', type: 'tempo', workout: 'Kros 14 km po ravnem: 4 km počasi (5:25–5:45) + 10 km @ 4:35–4:40. Raztezne vaje.' },
        { day: 'Sob', type: 'rest', workout: 'Odmor.' },
        { day: 'Ned', type: 'long', workout: 'Kros 28 km po ravnem (5:00–5:20), raztezne vaje, 6× stopnjevani tek.' },
      ],
    },
    {
      week: 11,
      title: '8. mar – 14. mar',
      phase: 'TEDEN 11: KLJUČNI 32 KM',
      focus: 'Ključni dolgi tek 32 km z zadnjimi 12 km na MP — generalka. Zadnji teden moči 2×. ~70 km',
      startDate: '2027-03-08',
      days: [
        { day: 'Pon', type: 'rest', workout: 'Odmor.' },
        { day: 'Tor', type: 'intervals', workout: 'Ogrevanje 3 km, 6× stopnjevani tek. 10 km spreminjanje hitrosti: 1 km @ 4:30 / 1 km @ 5:20. Iztek.', extra: [{ type: 'strength', workout: 'Legs + Plyo + Core.' }] },
        { day: 'Sre', type: 'easy', workout: 'Kros 12 km po ravnem (5:00–5:20), raztezne vaje.', extra: [{ type: 'strength', workout: 'Core.' }] },
        { day: 'Čet', type: 'easy', workout: 'Kros 10 km po razgibanem terenu (5:00–5:20), raztezne vaje, 6× stopnjevani tek.', extra: [{ type: 'strength', workout: 'Legs + Core.' }] },
        { day: 'Pet', type: 'intervals', workout: 'Ogrevanje 3 km, raztezne vaje, 6× stopnjevani tek. 12× 200 m v 42–44" (≈ 3:30–3:40/km), odmor 50". Iztek.' },
        { day: 'Sob', type: 'rest', workout: 'Odmor.' },
        { day: 'Ned', type: 'long', workout: '🔑 Kros 32 km po ravnem: 5:00–5:20, zadnjih 12 km @ 4:35–4:40. Raztezne vaje, 6× stopnjevani tek. Generalka: copati, zajtrk in geli kot na tekmi.' },
      ],
    },
    {
      week: 12,
      title: '15. mar – 21. mar',
      phase: 'TEDEN 12: LAŽJI TEDEN',
      focus: 'Lažji teden po 32 km. Moč od zdaj 1× na teden. ~51 km',
      startDate: '2027-03-15',
      days: [
        { day: 'Pon', type: 'rest', workout: 'Odmor.' },
        { day: 'Tor', type: 'intervals', workout: 'Ogrevanje 3 km, raztezne vaje, 6× stopnjevani tek. 3× 1.000 m v 3:50–4:00 (= 3:50–4:00/km), odmor 2:30 min + 3× 400 m v 86" (≈ 3:35/km), odmor 1:15 min. Iztek.', extra: [{ type: 'strength', workout: 'Legs + Core (manj ponovitev).' }] },
        { day: 'Sre', type: 'easy', workout: 'Kros 6 km po ravnem (5:00–5:20), raztezne vaje, 6× stopnjevani tek.' },
        { day: 'Čet', type: 'easy', workout: 'Kros 10 km po ravnem (5:00–5:20), raztezne vaje, 6× stopnjevani tek.' },
        { day: 'Pet', type: 'tempo', workout: 'Ogrevanje 3 km, raztezne vaje, 6× stopnjevanja. 6 km @ 4:15–4:20. Iztek.' },
        { day: 'Sob', type: 'rest', workout: 'Odmor.' },
        { day: 'Ned', type: 'long', workout: 'Kros 16 km po ravnem (5:00–5:20), raztezne vaje, 6× stopnjevani tek.' },
      ],
    },
    {
      week: 13,
      title: '22. mar – 28. mar',
      phase: 'TEDEN 13: ZADNJI TEŽJI TEDEN',
      focus: '15× 400 m in 8 km na pragu. ~66 km',
      startDate: '2027-03-22',
      days: [
        { day: 'Pon', type: 'rest', workout: 'Odmor.' },
        { day: 'Tor', type: 'intervals', workout: 'Ogrevanje 3 km, raztezne vaje, 6× stopnjevani tek. 15× 400 m v 86–90" (≈ 3:35–3:45/km), odmor 1 min. Iztek.', extra: [{ type: 'strength', workout: 'Legs + Core (manj ponovitev).' }] },
        { day: 'Sre', type: 'easy', workout: 'Kros 14 km po ravnem (5:00–5:20), raztezne vaje, 6× stopnjevani tek.' },
        { day: 'Čet', type: 'easy', workout: 'Kros 10 km po ravnem (5:00–5:20), raztezne vaje, 6× stopnjevani tek.' },
        { day: 'Pet', type: 'tempo', workout: 'Ogrevanje 3 km, raztezne vaje, stopnjevani teki. 8 km @ 4:15–4:20. Iztek.' },
        { day: 'Sob', type: 'rest', workout: 'Odmor.' },
        { day: 'Ned', type: 'long', workout: 'Kros 20 km po ravnem (5:00–5:20), raztezne vaje, 6× stopnjevani tek.' },
      ],
    },
    {
      week: 14,
      title: '29. mar – 4. apr',
      phase: 'TEDEN 14: TAPER',
      focus: 'Kilometri navzdol. Zadnja lahka moč v četrtek (10 dni pred tekmo). ~55 km',
      startDate: '2027-03-29',
      days: [
        { day: 'Pon', type: 'rest', workout: 'Odmor.' },
        { day: 'Tor', type: 'intervals', workout: 'Ogrevanje 3 km, 6× stopnjevani tek. 10 km spreminjanje hitrosti: 1 km @ 4:30 / 1 km @ 5:20. Iztek.' },
        { day: 'Sre', type: 'easy', workout: 'Kros 12 km po ravnem (5:00–5:20), raztezne vaje, 6× stopnjevani tek.' },
        { day: 'Čet', type: 'easy', workout: 'Kros 10 km po ravnem (5:00–5:20), raztezne vaje, 6× stopnjevani tek.', extra: [{ type: 'strength', workout: 'Zadnja lahka moč: Legs + Core (2 seriji, brez plyo).' }] },
        { day: 'Pet', type: 'tempo', workout: 'Ogrevanje 3 km, raztezne vaje, stopnjevani teki. 6 km @ 4:15–4:20. Iztek.' },
        { day: 'Sob', type: 'rest', workout: 'Odmor.' },
        { day: 'Ned', type: 'long', workout: 'Kros 14 km po ravnem (5:00–5:20), raztezne vaje, 6× stopnjevani tek.' },
      ],
    },
    {
      week: 15,
      title: '5. apr – 11. apr',
      phase: 'TEDEN 15: TEKMA',
      focus: '🏃 TEKMA TEDEN — spanje in ogljikovi hidrati. Od četrtka carb loading. ~28 km + tekma',
      startDate: '2027-04-05',
      days: [
        { day: 'Pon', type: 'rest', workout: 'Odmor.' },
        { day: 'Tor', type: 'intervals', workout: 'Ogrevanje 3 km, raztezne vaje, 6× stopnjevani tek. 6× 400 m v 86–90" (≈ 3:35–3:45/km), odmor 1:15 min. Iztek.' },
        { day: 'Sre', type: 'easy', workout: 'Kros 8 km po ravnem (5:00–5:20), raztezne vaje, 6× stopnjevani tek.' },
        { day: 'Čet', type: 'easy', workout: 'Odmor ALI ogrevanje 6 km, raztezne vaje, 6× stopnjevani tek.' },
        { day: 'Pet', type: 'easy', workout: 'Kros 6 km po ravnem, raztezne vaje, 6× stopnjevani tek.' },
        { day: 'Sob', type: 'rest', workout: 'Odmor.' },
        { day: 'Ned', type: 'race', workout: '🏃 BRATISLAVA MARATON — cilj 3:16:55 (4:40/km). Km 1–5 @ 4:45, nato 4:38–4:42.' },
      ],
    },
  ],
  raceStrategy: {
    pacing: [
      { section: 'Km 1-5', instruction: '4:45/km — namenoma počasneje. Prehiter začetek je bil razlog za zid na obeh preteklih maratonih.' },
      { section: 'Km 6-30', instruction: 'MP 4:38–4:42. Polovica ~1:38:30. Ne lovi izgubljenih sekund naenkrat.' },
      { section: 'Km 31-42', instruction: 'Če je vse mirno, drži tempo ali pospeši po malem. Če se pojavi krč: krajši korak, višja kadenca.' },
    ],
    nutrition: [
      { when: '3 dni prej', what: 'Carb loading (~8–10 g OH/kg na dan), malo vlaknin.' },
      { when: 'Zajtrk', what: '3 h pred štartom, preizkušen na dolgih tekih.' },
      { when: 'Med tekmo', what: 'Gel vsakih ~5–6 km (od km 5), kofeinska na km 20 in 32. Voda/izotonik na vsaki postaji. Vadi na vseh dolgih tekih z MP.' },
    ],
  },
  hrZones: {
    z1: { range: '< 140 bpm', purpose: 'Regeneracija' },
    z2: { range: '140-150 bpm', purpose: 'Aerobni kros in dolgi teki' },
    z3: { range: '151-165 bpm', purpose: 'MP (~158-163)' },
    z4: { range: '166-180 bpm', purpose: 'Laktatni prag' },
    z5: { range: '> 180 bpm', purpose: 'Intervali' },
  },
  // Benova legenda.
  paceZones: {
    recovery: '5:25-5:45 /km',
    easy: '5:00-5:20 /km',
    marathon: '4:35-4:40 /km',
    threshold: '4:15-4:25 /km',
    vo2max: '3:35-4:05 /km',
  },
};
