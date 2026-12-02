// Adventskalender (Dezember 2026): 24 Türchen, jeden Tag geht eins auf. Verpasste Tage lassen sich nachholen.
// Nur Text – die Bilder sind vorhandene Gegenstände. Gespeichert wird nur, wann ein Türchen geöffnet wurde
// (`state.advent`, Schlüssel 'JJJJ-TT' → Zeitpunkt), höchstens 24 kleine Zahlen je Jahr.
import { fromKey, type DayKey } from './date.ts';

export type AdventKind = 'gedanke' | 'auftrag' | 'geld' | 'fest';

export interface AdventDoor {
  kind: AdventKind;
  title: string;
  text: string;
  /** Bild (Schlüssel in ITEM_IMG; 'ylva' = Ylva freut sich, 'fenrir' = der Wolf) */
  pic: string;
}

export const ADVENT_KIND_NAME: Record<AdventKind, string> = {
  gedanke: 'Ylvas Gedanke',
  auftrag: 'Kleiner Auftrag',
  geld: 'Geld-Tipp aus Seehain',
  fest: 'Ein Festtag',
};

export const ADVENT: AdventDoor[] = [
  { kind: 'gedanke', pic: 'lantern', title: 'Ein kleines Licht', text: 'Im Advent wird es jeden Sonntag ein bisschen heller – eine Kerze nach der anderen. So ist es auch mit dir: Jeder kleine Schritt ist ein neues Licht. Was hat dich heute zum Lächeln gebracht?' },
  { kind: 'auftrag', pic: 'quill', title: 'Ein Dankeschön', text: 'Sag heute jemandem Danke, der sonst oft vergessen wird – vielleicht dem Busfahrer, der Lehrerin oder deiner Oma. Ein Danke kostet nichts und wärmt wie ein Feuer im Kamin.' },
  { kind: 'geld', pic: 'hourglass', title: 'Eine Woche warten', text: 'Auf dem Markt in Seehain sagen die alten Händler: „Was du heute unbedingt willst, prüf in sieben Tagen noch einmal.“ Oft will man es dann gar nicht mehr. Wenn du etwas unbedingt willst: Schreib es auf deine Wunschliste und schau nach einer Woche noch einmal.' },
  { kind: 'gedanke', pic: 'crystal', title: 'Noch nicht', text: 'Wenn du denkst „Das kann ich nicht“, dann häng ein kleines Wort dran: „noch nicht“. Auch Fenrir war einmal ein kleiner Welpe, der vieles noch nicht konnte. Jeden Tag ein bisschen – so wächst man.' },
  { kind: 'auftrag', pic: 'shell', title: 'Aufräumen mit Herz', text: 'Such dir heute ein Spielzeug oder Buch aus, mit dem du nicht mehr spielst, aber das noch schön ist. Vielleicht freut sich ein anderes Kind darüber. Frag deine Eltern, wo ihr es verschenken könnt.' },
  { kind: 'fest', pic: 'ring', title: 'Nikolaustag', text: 'Heute ist Nikolaus! Der echte Nikolaus hat heimlich verschenkt, ohne dass jemand wusste, von wem es kam. Kannst du heute auch jemandem eine heimliche kleine Freude machen – ein Bild, ein Zettel, ein Stück Schokolade?' },
  { kind: 'gedanke', pic: 'moon', title: 'Drei schöne Dinge', text: 'Ylva macht das jeden Abend: Bevor sie einschläft, denkt sie an drei schöne Dinge vom Tag. Auch an kleine – warme Socken, ein lustiger Witz, Sonne im Gesicht. Probier es heute Abend aus.' },
  { kind: 'geld', pic: 'potion', title: 'Brauchen oder wollen?', text: 'Brot brauchst du. Ein neues Spielzeug willst du. Beides ist in Ordnung! Aber wer zuerst an das denkt, was er braucht, hat am Ende des Monats keine Sorgen. Schau heute einmal: Was in deinem Zimmer hast du gebraucht – und was gewollt?' },
  { kind: 'auftrag', pic: 'lavender', title: 'Einfach helfen', text: 'Hilf heute bei etwas, ohne dass dich jemand fragt: Tisch decken, Schuhe ordnen, Blumen gießen. Und dann schau, was im Gesicht der anderen passiert.' },
  { kind: 'gedanke', pic: 'compass', title: 'Dein Kompass', text: 'Wenn du nicht weißt, was du tun sollst, frag dich: „Was würde ich tun, wenn ich mutig wäre?“ Oft weiß dein Herz die Antwort schon. Das ist dein innerer Kompass.' },
  { kind: 'geld', pic: 'stardust', title: 'Kleine Münzen, großer Berg', text: 'In Seehain erzählt man: Ein Mädchen legte jeden Tag eine einzige Kupfermünze in ein Glas. Alle lachten. Nach einem Jahr kaufte sie sich davon ein eigenes Boot. Auch kleine Beträge im Sparglas werden groß – wenn du dranbleibst.' },
  { kind: 'auftrag', pic: 'book', title: 'Ein Kompliment', text: 'Sag heute drei Menschen etwas Nettes, das du wirklich meinst. „Du hast so schön gemalt.“ „Danke, dass du mir zugehört hast.“ Komplimente sind wie kleine Geschenke, die nichts kosten.' },
  { kind: 'gedanke', pic: 'lantern', title: 'Lucia, das Licht im Dunkeln', text: 'Heute ist Luciatag. In Schweden tragen Kinder Kerzen durch die dunklen Häuser. Du kannst auch ein Licht sein: Wenn jemand traurig ist, reicht manchmal schon, dass du da bist.' },
  { kind: 'geld', pic: 'figurine', title: 'Teilen macht reich', text: 'In Seehain sagt man: „Ein geteilter Honigkuchen schmeckt doppelt.“ Wer teilt, verliert nichts – er gewinnt Freunde. Dein Teilen-Glas ist dafür da: Überleg dir, wem du damit eine Freude machen möchtest.' },
  { kind: 'auftrag', pic: 'key', title: 'Etwas reparieren', text: 'Gibt es etwas, das kaputt ist – ein Spielzeug, ein Buch mit losem Umschlag, eine Socke mit Loch? Versuch heute, es zu reparieren, vielleicht mit Hilfe. Was man repariert, muss man nicht neu kaufen. Und man hat es danach noch lieber.' },
  { kind: 'gedanke', pic: 'rune', title: 'Fehler sind Lehrer', text: 'Wer sich im Zauberwald dreimal verläuft, kennt den Weg beim vierten Mal besser als alle anderen. Wenn heute etwas schiefgeht: Frag nicht „Warum ich?“, sondern „Was lerne ich daraus?“' },
  { kind: 'geld', pic: 'map', title: 'Preise vergleichen', text: 'Auf dem Markt in Seehain kostet derselbe Apfel an einem Stand zwei Kupfer und am nächsten nur einen. Wer schaut, bevor er kauft, hat mehr übrig. Vergleich beim nächsten Einkauf mit deinen Eltern zwei Preise für dasselbe.' },
  { kind: 'auftrag', pic: 'bracelet', title: 'Ein Brief', text: 'Schreib oder mal heute einen kleinen Weihnachtsgruß für jemanden, den du lange nicht gesehen hast. Opa, eine Tante, eine alte Freundin. Post von Hand ist heute etwas ganz Besonderes.' },
  { kind: 'gedanke', pic: 'crystal', title: 'Du bist genug', text: 'Du musst nicht der Schnellste, Klügste oder Lauteste sein. Fenrir ist auch nicht der größte Wolf im Wald – aber der treueste. Was ist an dir besonders, das du heute an dir magst?' },
  { kind: 'geld', pic: 'ball', title: 'Geschenke ohne Geld', text: 'Die schönsten Geschenke kosten oft nichts: ein selbst gemaltes Bild, ein Gutschein für „einmal Tisch abräumen“, ein Lied. Überleg dir heute ein Geschenk, das du selbst machen kannst.' },
  { kind: 'auftrag', pic: 'moon', title: 'Draußen staunen', text: 'Heute ist der kürzeste Tag des Jahres – ab morgen werden die Tage wieder länger! Geh heute kurz raus und schau in den Himmel. Siehst du den Mond oder einen Stern? Ylva sagt: Wer staunt, ist nie arm.' },
  { kind: 'gedanke', pic: 'quill', title: 'Danke an dich', text: 'Schau zurück auf das ganze Jahr. Was hast du geschafft, gelernt, ausgehalten? Sag heute einmal zu dir selbst: „Das hab ich gut gemacht.“ Du darfst stolz auf dich sein.' },
  { kind: 'auftrag', pic: 'fenrir', title: 'Gemeinsam', text: 'Morgen ist Heiligabend. Mach heute etwas zusammen mit deiner Familie, das nichts kostet: zusammen backen, ein Spiel spielen, Geschichten erzählen. Das sind die Erinnerungen, die bleiben.' },
  { kind: 'fest', pic: 'ylva', title: 'Heiligabend', text: 'Frohe Weihnachten! Ylva, Lyra, Kael und Fenrir wünschen dir einen wunderschönen Abend. Das größte Geschenk sind die Menschen, die dich lieb haben – und du bist ein Geschenk für sie. Danke, dass du jeden Tag ein Türchen geöffnet hast.' },
];

/** Tag im Dezember (1–24), an dem das Türchen ist; null außerhalb. */
export function adventDayOf(today: DayKey): number | null {
  const d = fromKey(today);
  return d.getMonth() === 11 && d.getDate() <= 24 ? d.getDate() : null;
}

/** Der Kalender ist vom 1.12. bis zum 6.1. zu sehen (danach bis zum nächsten Dezember weg). */
export function adventVisible(today: DayKey): boolean {
  const d = fromKey(today);
  return d.getMonth() === 11 || (d.getMonth() === 0 && d.getDate() <= 6);
}

/** Das Jahr des Kalenders (im Januar das vom Dezember davor). */
export function adventYear(today: DayKey): number {
  const d = fromKey(today);
  return d.getMonth() === 0 ? d.getFullYear() - 1 : d.getFullYear();
}

/** Bis zu welchem Türchen darf man öffnen? (im Januar alle) */
export function adventUnlocked(today: DayKey): number {
  const d = fromKey(today);
  if (d.getMonth() === 0) return 24;
  if (d.getMonth() !== 11) return 0;
  return Math.min(24, d.getDate());
}

export const adventKey = (year: number, door: number) => `${year}-${door < 10 ? '0' + door : door}`;

export function adventOpened(advent: Record<string, number> | undefined, year: number, door: number): boolean {
  return !!advent && advent[adventKey(year, door)] !== undefined;
}

/** Wie viele Türchen warten noch (freigeschaltet, aber nicht offen)? */
export function adventWaiting(advent: Record<string, number> | undefined, today: DayKey): number {
  if (!adventVisible(today)) return 0;
  const y = adventYear(today);
  let n = 0;
  for (let i = 1; i <= adventUnlocked(today); i++) if (!adventOpened(advent, y, i)) n++;
  return n;
}

/** Feste, gemischte Reihenfolge der Türchen im Raster (wie bei einem echten Kalender). */
export const ADVENT_GRID = [7, 15, 1, 22, 11, 4, 18, 13, 24, 2, 9, 20, 5, 16, 12, 23, 3, 19, 8, 14, 21, 6, 17, 10];
