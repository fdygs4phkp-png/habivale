// Trophäe teilen – iPhone/Android (später): vorerst als Text über das Teilen-Menü.
// Im Browser malt `shareTrophy.web.ts` ein Bild mit Habivale-Schriftzug.
import { Share } from 'react-native';

export interface ShareTrophy {
  name: string;
  text: string;
  date: string;
  img: number;
}

export async function shareTrophy(t: ShareTrophy): Promise<'shared' | 'saved' | 'cancel'> {
  await Share.share({ message: `🏆 ${t.name} – ${t.text}\nVerdient am ${t.date} in der Habivale-App.` });
  return 'shared';
}
