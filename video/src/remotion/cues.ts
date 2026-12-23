// One list for the burnt-in captions, the voice script and the subtitle file (scripts/srt.mjs). Times in seconds.
export type Cue = { from: number; to: number; lines: string[]; chapter?: string };

export const cues: Cue[] = [
  { from: 0, to: 2.4, lines: ['Neu in Wien?'] },
  { from: 2.4, to: 5.1, lines: ['Und schon wieder', 'nur am Handy?'] },
  { from: 5.2, to: 8.5, lines: ['Ein Zeitlimit hast du', 'bestimmt schon probiert.'] },
  { from: 8.6, to: 11.8, lines: ['Einmal tippen,', 'und es ist wieder weg.'] },
  { from: 11.9, to: 15.2, lines: ['Willenskraft allein', 'reicht nicht.'] },
  { from: 15.3, to: 19.6, lines: ['Es geht leichter, wenn', 'draußen etwas wartet.'] },
  { from: 19.8, to: 23.8, lines: ['Obliko sperrt die Apps,', 'die du aussuchst.'] },
  { from: 24, to: 27.6, lines: ['Such dir dafür', 'eine Quest aus.'], chapter: '1  Quest wählen' },
  { from: 27.7, to: 31.4, lines: ['Du hast jeden Tag', 'drei zur Auswahl.'], chapter: '1  Quest wählen' },
  { from: 31.6, to: 35.4, lines: ['Geh mindestens 300 Meter', 'von zu Hause weg.'], chapter: '2  300 m raus' },
  { from: 35.5, to: 39.2, lines: ['Wo du wohnst,', 'bleibt auf deinem Handy.'], chapter: '2  300 m raus' },
  { from: 39.4, to: 43.2, lines: ['Mach ein Foto', 'und danach ein Selfie.'], chapter: '3  Foto + Selfie' },
  { from: 43.3, to: 47, lines: ['Du suchst aus,', 'wer beides sieht.'], chapter: '3  Foto + Selfie' },
  { from: 47.2, to: 51.2, lines: ['Dann gehen deine Apps', 'wieder auf.'], chapter: '4  Apps wieder offen' },
  { from: 51.3, to: 56, lines: ['Wie lange, das stellst', 'du selbst ein.'], chapter: '4  Apps wieder offen' },
  { from: 56.2, to: 60, lines: ['Du hast heute keine Zeit?', 'Dann nimm dir frei.'] },
  { from: 60.1, to: 66, lines: ['Der Feed ist irgendwann', 'einfach zu Ende.'] },
  { from: 66.2, to: 71, lines: ['Wir wollen, dass du', 'weniger in Obliko bist', 'und mehr draußen.'] },
  { from: 71.2, to: 74.8, lines: ['In den Gruppen siehst du,', 'was die anderen machen.'] },
  { from: 74.9, to: 78.2, lines: ['Jeder Ort kommt', 'auf deine Karte.'] },
  { from: 78.3, to: 81.4, lines: ['Gehst du zu einem Event,', 'zählt das auch als Quest.'] },
  { from: 81.6, to: 88, lines: ['Erst raus, dann Insta.'] },
];
