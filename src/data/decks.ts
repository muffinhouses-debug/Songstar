import type { Deck, Song } from '../types';

const W = (t: string, a: string, y: number, w: string[]): Song => ({ t, a, y, w, u: null });

export const BUILTIN_DECKS: Pick<Deck, 'name' | 'sub' | 'songs'>[] = [
  {
    name: 'Spotify Wrapped 2026: Top-Songs',
    sub: 'Global, DE, AT, CH, US',
    songs: [
      W("End of Beginning","Djo",2022,["Global #1"]),
      W("Babydoll","Dominic Fike",2018,["Global #2","AT #2"]),
      W("back to friends","sombr",2024,["Global #3"]),
      W("Beauty And A Beat","Justin Bieber feat. Nicki Minaj",2012,["Global #4","DE #3"]),
      W("SWIM","BTS",2026,["Global #5"]),
      W("Man I Need","Olivia Dean",2025,["Global #6","US #3"]),
      W("The Fate of Ophelia","Taylor Swift",2025,["Global #7","AT #8","CH #9"]),
      W("DtMF","Bad Bunny",2025,["Global #8"]),
      W("Billie Jean","Michael Jackson",1983,["Global #9"]),
      W("Iris","Goo Goo Dolls",1998,["Global #10"]),
      W("Mr. Brightside","The Killers",2003,["DE #1","AT #1","US #5"]),
      W("Lush Life","Zara Larsson",2015,["DE #2","AT #3","CH #4"]),
      W("Choosin' Texas","Ella Langley",2025,["US #1"]),
      W("Earrings","Malcolm Todd",2024,["US #2"]),
      W("WHERE IS MY HUSBAND!","RAYE",2025,["CH #7","AT Top 10"]),
      W("Ordinary","Alex Warren",2025,["CH #5"]),
      W("NUEVAYoL","Bad Bunny",2025,["CH #10"]),
    ],
  },
  {
    name: 'Bonus: Hits der Top-Artists 2026',
    sub: 'Linkin Park, Taylor Swift, Drake …',
    songs: [
      W("In the End","Linkin Park",2000,["Top-Artist DE #1"]),
      W("Numb","Linkin Park",2003,["Top-Artist DE #1"]),
      W("The Emptiness Machine","Linkin Park",2024,["Top-Artist DE #1"]),
      W("Love Story","Taylor Swift",2008,["Top-Artist DE #2"]),
      W("Shake It Off","Taylor Swift",2014,["Top-Artist DE #2"]),
      W("One Dance","Drake feat. Wizkid & Kyla",2016,["Top-Artist DE #4"]),
      W("Blinding Lights","The Weeknd",2019,["Top-Artist DE #7"]),
      W("Umbrella","Rihanna feat. Jay-Z",2007,["Top-Artist DE #8"]),
      W("Titanium","David Guetta feat. Sia",2011,["Top-Artist DE #9"]),
      W("When Love Takes Over","David Guetta feat. Kelly Rowland",2009,["Top-Artist DE #9"]),
      W("Tití Me Preguntó","Bad Bunny",2022,["Top-Artist Global #1"]),
      W("Black or White","Michael Jackson",1991,["Top-Artist CH #8"]),
    ],
  },
];
