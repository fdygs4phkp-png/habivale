// Premium-Codes für Testfamilien – nur für Betreiber (Supabase-Tabelle app_admins).
// Ein Code schaltet Premium im Erwachsenen-Konto frei (Laufzeit ab Einlösen); Eltern geben es an die Kinderprofile weiter.
import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Platform, Pressable, Share, Text, View } from 'react-native';
import { errorText, useAccount, type PremiumCodeRow } from '../state/account';
import { ask, Button, Card, Chip, Field, H2, Icon, P, Screen, tell } from '../ui/kit';
import { C, F } from '../ui/theme';

const MONTHS = [1, 3, 6, 12];
const de = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString('de-DE') : '');

async function copy(text: string) {
  if (Platform.OS === 'web' && navigator.clipboard) {
    await navigator.clipboard.writeText(text);
    tell('Kopiert', text);
  } else await Share.share({ message: text });
}

function statusOf(c: PremiumCodeRow): { text: string; color: string } {
  if (c.revoked_at) return { text: 'gesperrt', color: C.dim };
  if (c.redeemed_at) {
    const live = c.until && Date.parse(c.until) > Date.now();
    return { text: `eingelöst am ${de(c.redeemed_at)}${c.redeemed_email ? ' von ' + c.redeemed_email : ''} · Premium ${live ? 'bis' : 'abgelaufen am'} ${de(c.until)}`, color: live ? C.mint : C.dim };
  }
  if (Date.parse(c.expires_at) < Date.now()) return { text: `nicht eingelöst, abgelaufen am ${de(c.expires_at)}`, color: C.dim };
  return { text: `offen · einlösbar bis ${de(c.expires_at)}`, color: C.gold };
}

export default function Codes() {
  const account = useAccount();
  const [note, setNote] = useState('');
  const [months, setMonths] = useState(3);
  const [list, setList] = useState<PremiumCodeRow[] | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setList(await account.adminCodes.list());
    } catch (e) {
      tell('Liste nicht geladen', errorText(e));
      setList([]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // erst laden, wenn das Konto bereit ist und als Betreiber erkannt wurde (auch nach dem Neuladen der Seite)
  useEffect(() => {
    if (account.isAdmin) void load();
  }, [load, account.isAdmin]);

  const create = async () => {
    setBusy(true);
    try {
      const code = await account.adminCodes.create(note, months);
      setNote('');
      await load();
      if (await ask('Code erstellt', `${code}\n\n${months} ${months === 1 ? 'Monat' : 'Monate'} Premium ab dem Einlösen, einlösbar 60 Tage. Jetzt kopieren?`, 'Kopieren')) await copy(code);
    } catch (e) {
      tell('Das ging nicht', errorText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen
      title="Premium-Codes"
      sub="Nur für Betreiber"
      right={
        <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace('/einstellungen'))} accessibilityRole="button" accessibilityLabel="Schließen" style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="close" color={C.dim} />
        </Pressable>
      }
    >
      {!account.isAdmin ? (
        <Card>
          <P dim>Diese Seite ist nur für Betreiber.</P>
        </Card>
      ) : (
        <>
          <Card>
            <H2>Neuer Code</H2>
            <P dim>Für eine Testfamilie. Die Eltern lösen ihn unter Einstellungen → Premium in ihrem Konto ein; Premium gilt dann für die ganze Familie.</P>
            <Field label="Für wen? (nur für euch sichtbar)" value={note} onChangeText={setNote} maxLength={80} placeholder="z. B. Familie Müller (Discord)" />
            <P dim>Laufzeit ab dem Einlösen:</P>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {MONTHS.map((m) => <Chip key={m} title={`${m} ${m === 1 ? 'Monat' : 'Monate'}`} on={months === m} onPress={() => setMonths(m)} />)}
            </View>
            <Button title={busy ? 'Einen Moment …' : 'Code erstellen'} icon="plus" disabled={busy} onPress={create} />
          </Card>

          <H2>Alle Codes</H2>
          {list === null ? <P dim>Wird geladen …</P> : list.length === 0 ? <P dim>Noch keine Codes.</P> : null}
          {(list || []).map((c) => {
            const st = statusOf(c);
            const open = !c.redeemed_at && !c.revoked_at && Date.parse(c.expires_at) >= Date.now();
            return (
              <Card key={c.code}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Text selectable style={{ flex: 1, color: C.text, fontFamily: F.bold, fontSize: 18, letterSpacing: 1 }}>{c.code}</Text>
                  <Pressable onPress={() => void copy(c.code)} accessibilityRole="button" accessibilityLabel={`${c.code} kopieren`} style={{ padding: 8 }}>
                    <Icon name="content-copy" color={C.gold} />
                  </Pressable>
                </View>
                {c.note ? <P>{c.note}</P> : null}
                <P dim>{`${c.months} ${c.months === 1 ? 'Monat' : 'Monate'} · erstellt am ${de(c.created_at)}`}</P>
                <Text style={{ color: st.color, fontFamily: F.text, fontSize: 15 }}>{st.text}</Text>
                {open ? (
                  <Button
                    title="Code sperren"
                    kind="ghost"
                    icon="block-helper"
                    onPress={async () => {
                      if (!(await ask('Code sperren?', `${c.code} lässt sich danach nicht mehr einlösen.`, 'Sperren'))) return;
                      try {
                        await account.adminCodes.revoke(c.code);
                        await load();
                      } catch (e) {
                        tell('Das ging nicht', errorText(e));
                      }
                    }}
                  />
                ) : null}
              </Card>
            );
          })}
        </>
      )}
    </Screen>
  );
}
