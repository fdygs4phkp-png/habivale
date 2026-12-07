import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import { AREA_NAME } from '../logic/journal.ts';
import { formatEuro, JARS } from '../logic/money.ts';
import { ageStage, type Avatar, type ChildProfile } from '../logic/types.ts';
import { errorText, useAccount, type ChildView } from '../state/account';
import { useStore } from '../state/store';
import { IMG } from '../ui/images';
import { ask, Bar, Button, Card, Chip, Field, Grid, H2, Icon, P, Screen, Sheet, useLayout } from '../ui/kit';
import { HABIT_ICONS } from '../ui/habitIcons';
import { PRAISE_TEXTS, STICKERS } from '../ui/images';
import { parseEuro } from '../logic/money.ts';
import { WD_SHORT_DE } from '../logic/date.ts';
import { C, F, JAR_COLOR, JAR_NAME } from '../ui/theme';

// Höchstzahl der Kinderprofile je Familie (Server: family_add_child, Migration family_max_children_5).
const MAX_CHILDREN = 5;
const STAGE_NAME = { kind: 'Kinder-Modus (8–11)', jugend: 'Jugend-Modus (12–15)', erwachsen: 'ab 16' } as const;
const YEAR = new Date().getFullYear();
const YEARS = Array.from({ length: 11 }, (_, i) => YEAR - 18 + i); // 18 bis 8 Jahre

function appUrl(path: string): string {
  if (Platform.OS === 'web' && typeof window !== 'undefined') return window.location.origin + '/habivale/' + path;
  return 'https://fdygs4phkp-png.github.io/habivale/' + path;
}

function InviteCard({ name, code, expires }: { name: string; code: string; expires: string }) {
  return (
    <Card style={{ borderColor: C.gold, alignItems: 'center' }}>
      <H2>Code für {name}</H2>
      <View style={{ backgroundColor: '#fff', padding: 12, borderRadius: 12 }}>
        <QRCode value={appUrl('verbinden?code=' + code)} size={170} />
      </View>
      <Text style={s.code} selectable>{code.slice(0, 4)} {code.slice(4)}</Text>
      <P dim style={{ textAlign: 'center' }}>
        Auf dem Tablet oder Handy von {name}: den QR-Code mit der Kamera scannen – oder Habivale öffnen, „Meine Eltern haben mir einen Code gegeben“ antippen und den Code eingeben.
        Gültig bis {new Date(expires).toLocaleString('de-DE', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' })} Uhr, nur einmal.
      </P>
    </Card>
  );
}

type Act = 'suggest' | 'allowance' | 'praise';

type BonusKind = 'none' | 'p10' | 'p20' | 'e1';
const BONUS_KINDS: { k: BonusKind; t: string }[] = [
  { k: 'none', t: 'Ohne' },
  { k: 'p10', t: '+10 %' },
  { k: 'p20', t: '+20 %' },
  { k: 'e1', t: '+1 €' },
];
function bonusCents(cents: number, k: BonusKind): number {
  if (k === 'e1') return 100;
  if (k === 'p10' || k === 'p20') return Math.max(1, Math.round((cents * (k === 'p10' ? 10 : 20)) / 100));
  return 0;
}

/** Für Eltern: warum drei Gläser, ein Job und ein Spar-Bonus. */
function JarsHowTo() {
  const [open, setOpen] = useState(false);
  return (
    <Card>
      <Pressable onPress={() => setOpen(!open)} accessibilityRole="button" aria-expanded={open} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Icon name="cash-multiple" color={C.gold} />
        <Text style={[s.name, { flex: 1 }]}>Taschengeld mit drei Gläsern – so funktioniert es</Text>
        <Icon name={open ? 'chevron-up' : 'chevron-down'} color={C.dim} />
      </Pressable>
      {open ? (
        <View style={{ gap: 10 }}>
          <P><Text style={s.strong}>1. Ein kleiner Job.</Text> Gebt eurem Kind eine feste Aufgabe für die Woche, zum Beispiel den Müll rausbringen oder die Spülmaschine ausräumen. Dafür gibt es einen festen Betrag, etwa 5 €. So lernt es: Geld ist der Lohn für Arbeit. Was alle in der Familie ohnehin tun (Zimmer aufräumen, beim Tischdecken helfen), bleibt unbezahlt.</P>
          <P><Text style={s.strong}>2. Erst aufteilen, dann ausgeben.</Text> Sobald das Geld da ist, wird es verteilt: 50 % ins Sparglas, 40 % ins Ausgeben-Glas, 10 % ins Teilen-Glas. Habivale macht das automatisch – die Aufteilung kann euer Kind auf seiner Taschengeld-Seite ändern.</P>
          <P><Text style={s.strong}>3. Euer Spar-Bonus.</Text> Legt jede Woche etwas dazu – zum Beispiel 10 % oder 1 € –, und zwar nur ins Sparglas. Wie ein kleiner Zins zeigt das: Wer spart, dessen Geld wächst. Viele Familien machen das so; wichtig ist, die Regel vorher festzulegen.</P>
          <P><Text style={s.strong}>Was euer Kind dabei lernt:</Text> Sparen lohnt sich und macht große Wünsche möglich. Ausgeben darf Freude machen – ohne schlechtes Gewissen, weil der Rest sicher ist. Und wer etwas hat, kann mit anderen teilen. Geteilte Freude ist doppelte Freude.</P>
          <P dim>In Habivale ist kein echtes Geld: Die App hält nur fest, was in den Gläsern liegt.</P>
        </View>
      ) : null}
    </Card>
  );
}

function ChildCard({ v, onInvite, onRemove, onAct }: { v: ChildView; onInvite: () => void; onRemove: () => void; onAct: (a: Act) => void }) {
  const snap = v.snapshot;
  const stage = ageStage(v.profile.birthYear);
  return (
    <Card style={{ flex: 1 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Image source={v.profile.avatar === 'kael' ? IMG.kaelHead : IMG.lyraHead} style={s.avatar} />
        <View style={{ flex: 1 }}>
          <Text style={s.name}>{v.profile.name}</Text>
          <Text style={s.small}>{STAGE_NAME[stage]} · Jahrgang {v.profile.birthYear}</Text>
          <Text style={[s.small, { color: v.left ? C.dim : v.connected ? C.mint : C.gold }]}>{v.left ? 'Eigenes Konto' : v.connected ? 'Gerät verbunden' : 'Noch kein Gerät verbunden'}</Text>
        </View>
      </View>
      {v.left ? (
        <>
          <P>{v.profile.name} hat jetzt ein eigenes Konto (oder das Profil wurde auf einem anderen Gerät entfernt). Ihr seht hier nichts mehr – das ist ab 16 so gewollt. Wenn {v.profile.name} mag, kann sie oder er euch später selbst etwas zeigen.</P>
          <Chip title="Aus der Liste nehmen" on={false} onPress={onRemove} />
        </>
      ) : null}

      {snap?.habits ? (
        <View style={{ gap: 6 }}>
          <Text style={s.head}>Gewohnheiten (letzte 14 Tage)</Text>
          {snap.habits.length === 0 ? <P dim>Noch keine.</P> : null}
          {snap.habits.map((h) => (
            <View key={h.name} style={{ gap: 4 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Icon name={h.icon} size={20} color={C.gold} />
                <Text style={[s.small, { color: C.text, flex: 1 }]}>{h.name}</Text>
                <Text style={s.small}>{h.streak > 0 ? `${h.streak} in Folge` : ''}</Text>
              </View>
              <View style={{ flexDirection: 'row', gap: 3 }}>
                {h.days.map((d, i) => (
                  <View key={i} style={[s.dot, d === 1 ? { backgroundColor: C.mint } : d === 0 ? { backgroundColor: 'rgba(243,235,214,0.15)' } : { backgroundColor: 'transparent', borderWidth: 1, borderColor: 'rgba(243,235,214,0.12)' }]} />
                ))}
              </View>
            </View>
          ))}
        </View>
      ) : null}

      {snap?.goals ? (
        <View style={{ gap: 6 }}>
          <Text style={s.head}>Ziele</Text>
          {snap.goals.length === 0 ? <P dim>Noch keine.</P> : null}
          {snap.goals.map((g) => (
            <View key={g.title} style={{ gap: 4 }}>
              <Text style={[s.small, { color: C.text }]}>{g.reached ? '✓ ' : ''}{g.title} · {AREA_NAME[g.area]}</Text>
              <Bar value={g.progress} color={C.lavender} height={8} />
            </View>
          ))}
        </View>
      ) : null}

      {snap?.money ? (
        <View style={{ gap: 6 }}>
          <Text style={s.head}>Drei Gläser</Text>
          <View style={{ flexDirection: 'row', justifyContent: 'space-around' }}>
            {JARS.map((j) => (
              <View key={j} style={{ alignItems: 'center' }}>
                <Text style={[s.small, { color: JAR_COLOR[j] }]}>{JAR_NAME[j]}</Text>
                <Text style={[s.small, { color: C.text, fontFamily: F.bold }]}>{formatEuro(snap.money!.balances[j])}</Text>
              </View>
            ))}
          </View>
          {(snap.money.goals || []).map((g) => <P key={g.name} dim>Sparziel {g.name}: {formatEuro(g.saved)} von {formatEuro(g.cents)}</P>)}
        </View>
      ) : null}

      {v.connected && !(snap?.habits || snap?.goals || snap?.money) ? <P dim>{v.profile.name} teilt gerade nichts mit dir.</P> : null}
      {snap ? <P dim>Stand: {new Date(snap.at).toLocaleString('de-DE', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' })} · Das Tagebuch bleibt immer privat.</P> : null}

      {!v.left && v.connected && v.pub ? (
        <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
          <Button title="Gewohnheit vorschlagen" kind="ghost" icon="lightbulb-on-outline" onPress={() => onAct('suggest')} />
          <Button title="Taschengeld" kind="ghost" icon="cash-plus" onPress={() => onAct('allowance')} />
          <Button title="Lob schicken" kind="ghost" icon="star-outline" onPress={() => onAct('praise')} />
        </View>
      ) : null}
      {v.left ? null : <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
        <Chip title={v.connected ? 'Neues Gerät verbinden' : 'Neuer Code'} on={false} onPress={onInvite} />
        <Chip title="Profil entfernen" on={false} onPress={onRemove} />
      </View>}
    </Card>
  );
}

export default function Family() {
  const a = useAccount();
  const { state } = useStore();
  const { tablet } = useLayout();
  const fam = state.family?.role === 'parent' ? state.family : null;
  const [views, setViews] = useState<ChildView[]>([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [invite, setInvite] = useState<{ name: string; code: string; expires: string } | null>(null);
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const [year, setYear] = useState<number | null>(null);
  const [avatar, setAvatar] = useState<Avatar>('lyra');
  const [act, setAct] = useState<{ a: Act; v: ChildView } | null>(null);
  const [sent, setSent] = useState<string | null>(null);
  const [hName, setHName] = useState('');
  const [hIcon, setHIcon] = useState(HABIT_ICONS[0]);
  const [hDays, setHDays] = useState<number[]>([0, 1, 2, 3, 4, 5, 6]);
  const [amount, setAmount] = useState('');
  const [bonusKind, setBonusKind] = useState<BonusKind>('p10');
  const [note, setNote] = useState('');
  const [sticker, setSticker] = useState('star');
  const [text, setText] = useState(PRAISE_TEXTS[0]);
  const me = state.profileName || 'Deine Eltern';
  const openAct = (a: Act, v: ChildView) => {
    setHName('');
    setHIcon(HABIT_ICONS[0]);
    setHDays([0, 1, 2, 3, 4, 5, 6]);
    setAmount('');
    setBonusKind('p10');
    setNote('von ' + me);
    setSticker('star');
    setText(PRAISE_TEXTS[0]);
    setSent(null);
    setAct({ a, v });
  };
  const send = () => {
    if (!act) return;
    const cents = parseEuro(amount);
    void run(async () => {
      if (act.a === 'suggest') await a.sendToChild(act.v, { type: 'suggest', from: me, habit: { name: hName.trim().slice(0, 40), icon: hIcon, days: hDays } });
      else if (act.a === 'allowance') {
        const bonus = bonusCents(cents!, bonusKind);
        await a.sendToChild(act.v, { type: 'allowance', from: me, cents: cents!, note: note.trim().slice(0, 60), ...(bonus ? { bonus } : {}) });
      }
      else await a.sendToChild(act.v, { type: 'praise', from: me, sticker, text });
      setSent(`Gesendet! ${act.v.profile.name} sieht es beim nächsten Öffnen von Habivale.`);
      setAct(null);
    });
  };

  const run = async (f: () => Promise<void>) => {
    setBusy(true);
    setMsg(null);
    try {
      await f();
    } catch (e) {
      setMsg(errorText(e));
    } finally {
      setBusy(false);
    }
  };
  const reload = useCallback(() => run(async () => setViews(await a.loadChildren())), [a]);
  const childCount = fam?.children.length ?? 0;
  useEffect(() => {
    if (fam && a.status === 'idle') void reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fam?.familyId, childCount, a.status === 'idle']);

  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));
  const right = (
    <Pressable onPress={close} accessibilityRole="button" accessibilityLabel="Schließen" style={s.x}>
      <Icon name="close" color={C.dim} />
    </Pressable>
  );

  if (a.isChild) {
    return (
      <Screen title="Familie" right={right}>
        <P>Dieses Gerät gehört zu einem Kinderprofil. Die Familie verwalten deine Eltern auf ihrem Gerät.</P>
      </Screen>
    );
  }

  if (a.status === 'none' || a.status === 'locked') {
    return (
      <Screen title="Familienkonto" sub="Für Eltern" right={right}>
        <Card>
          <P>Mit dem Familienkonto legt ihr Profile für eure Kinder an. Die Kinder verbinden ihr Tablet oder Handy mit einem Code – ganz ohne eigene E-Mail-Adresse.</P>
          <P>Ihr seht nur, was euer Kind freigibt: Gewohnheiten, Ziele und – bei Jüngeren – die drei Gläser. Das Tagebuch bleibt immer privat.</P>
          <P dim>Dafür braucht ihr zuerst ein eigenes Konto.</P>
          <Button title="Zum Konto" icon="account-outline" onPress={() => router.push('/konto')} />
        </Card>
      </Screen>
    );
  }

  return (
    <Screen title="Familienkonto" sub="Für Eltern" right={right}>
      {!fam ? (
        <Card>
          <H2>Familie gründen</H2>
          <P>Danach könnt ihr Kinderprofile anlegen. Die Daten eurer Kinder sind verschlüsselt – auch wir können sie nicht lesen.</P>
          <Button title={busy ? 'Einen Moment …' : 'Familie gründen'} icon="home-heart" disabled={busy} onPress={() => run(a.createFamily)} />
        </Card>
      ) : (
        <>
          {invite ? <InviteCard {...invite} /> : null}
          <JarsHowTo />

          <Grid cols={tablet ? 2 : 1}>
            {views.map((v) => (
              <ChildCard
                key={v.profile.memberId}
                v={v}
                onAct={(x) => openAct(x, v)}
                onInvite={() => run(async () => setInvite({ name: v.profile.name, ...(await a.newInvite(v.profile)) }))}
                onRemove={async () => {
                  if (!v.left && !(await ask('Profil entfernen?', `Das Profil von ${v.profile.name} und alle Daten darin werden gelöscht. Das Gerät deines Kindes ist danach nicht mehr verbunden.`, 'Entfernen'))) return;
                  await run(async () => {
                    await a.removeChild(v.profile as ChildProfile);
                    setInvite(null);
                  });
                }}
              />
            ))}
          </Grid>
          {fam.children.length === 0 ? <P dim>Noch kein Kinderprofil.</P> : null}

          {adding ? (
            <Card>
              <H2>Kind hinzufügen</H2>
              <Field label="Vorname oder Spitzname" value={name} onChangeText={setName} maxLength={30} />
              <P dim>Geburtsjahr (wir speichern kein Geburtsdatum)</P>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {YEARS.map((y) => <Chip key={y} title={String(y)} on={year === y} onPress={() => setYear(y)} />)}
              </View>
              {year ? <P dim>{STAGE_NAME[ageStage(year)]}</P> : null}
              <P dim>Wer begleitet dein Kind?</P>
              <View style={{ flexDirection: 'row', gap: 12 }}>
                {(['lyra', 'kael'] as Avatar[]).map((av) => (
                  <Pressable key={av} onPress={() => setAvatar(av)} accessibilityRole="radio" aria-checked={avatar === av} style={[s.pick, avatar === av && { borderColor: C.gold }]}>
                    <Image source={av === 'lyra' ? IMG.lyraHead : IMG.kaelHead} style={s.avatar} />
                    <Text style={s.small}>{av === 'lyra' ? 'Lyra' : 'Kael'}</Text>
                  </Pressable>
                ))}
              </View>
              <Button
                title={busy ? 'Einen Moment …' : 'Profil anlegen und Code erstellen'}
                disabled={!name.trim() || !year || busy}
                onPress={() =>
                  run(async () => {
                    const r = await a.addChild(name, year!, avatar);
                    setInvite({ name: name.trim(), ...r });
                    setAdding(false);
                    setName('');
                    setYear(null);
                  })
                }
              />
              <Button title="Abbrechen" kind="ghost" onPress={() => setAdding(false)} />
            </Card>
          ) : (
            fam.children.length >= MAX_CHILDREN ? <P dim>Zu einer Familie gehören bis zu {MAX_CHILDREN} Kinderprofile.</P> : <Button title="Kind hinzufügen" icon="account-plus-outline" onPress={() => setAdding(true)} />
          )}
          <Button title="Aktualisieren" kind="ghost" icon="refresh" onPress={reload} disabled={busy} />
        </>
      )}
      {sent ? <P style={{ color: C.mint }}>{sent}</P> : null}
      {msg ? <P style={{ color: '#F2A7A0' }}>{msg}</P> : null}

      <Sheet visible={!!act} onClose={() => setAct(null)} title={act?.a === 'suggest' ? `Gewohnheit für ${act.v.profile.name}` : act?.a === 'allowance' ? `Taschengeld für ${act?.v.profile.name}` : `Lob für ${act?.v.profile.name}`}>
        {act?.a === 'suggest' ? (
          <>
            <P dim>Dein Kind entscheidet selbst, ob es den Vorschlag annimmt.</P>
            <Field label="Gewohnheit" value={hName} onChangeText={setHName} maxLength={40} placeholder="z. B. 15 Minuten lesen" />
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {HABIT_ICONS.slice(0, 16).map((ic) => (
                <Pressable key={ic} onPress={() => setHIcon(ic)} accessibilityRole="button" aria-selected={ic === hIcon} accessibilityLabel={ic} style={[s.iconBtn, ic === hIcon && { backgroundColor: C.gold, borderColor: C.gold }]}>
                  <Icon name={ic} size={24} color={ic === hIcon ? C.bg : C.gold} />
                </Pressable>
              ))}
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {[1, 2, 3, 4, 5, 6, 0].map((d) => <Chip key={d} title={WD_SHORT_DE[d]} on={hDays.includes(d)} onPress={() => setHDays(hDays.includes(d) ? hDays.filter((x) => x !== d) : [...hDays, d])} />)}
            </View>
            <Button title="Vorschlag schicken" disabled={!hName.trim() || !hDays.length || busy} onPress={send} />
          </>
        ) : act?.a === 'allowance' ? (
          <>
            <P dim>Wird automatisch auf die drei Gläser deines Kindes verteilt. Kein echtes Geld – nur zum Festhalten.</P>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {['1', '2', '5', '10'].map((x) => <Chip key={x} title={x + ' €'} on={amount === x} onPress={() => setAmount(x)} />)}
            </View>
            <Field label="Betrag in €" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" placeholder="z. B. 2,50" />
            <Field label="Wofür? (zum Beispiel der Job der Woche)" value={note} onChangeText={setNote} maxLength={60} placeholder="z. B. für Müll rausbringen" />
            <P dim>Spar-Bonus von euch – kommt zusätzlich ganz ins Sparglas:</P>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {BONUS_KINDS.map((b) => <Chip key={b.k} title={b.t} on={bonusKind === b.k} onPress={() => setBonusKind(b.k)} />)}
            </View>
            {parseEuro(amount) && bonusCents(parseEuro(amount)!, bonusKind) ? (
              <P dim>Dazu {formatEuro(bonusCents(parseEuro(amount)!, bonusKind))} Spar-Bonus. So sieht {act.v.profile.name}: Wer spart, dessen Geld wächst.</P>
            ) : null}
            <Button title="Eintragen" disabled={!parseEuro(amount) || busy} onPress={send} />
          </>
        ) : act ? (
          <>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, justifyContent: 'center' }}>
              {Object.entries(STICKERS).map(([k, img]) => (
                <Pressable key={k} onPress={() => setSticker(k)} accessibilityRole="radio" aria-checked={sticker === k} accessibilityLabel={k} style={[s.sticker, sticker === k && { borderColor: C.gold }]}>
                  <Image source={img} style={{ width: 56, height: 56 }} contentFit="contain" />
                </Pressable>
              ))}
            </View>
            <View style={{ gap: 8 }}>
              {PRAISE_TEXTS.map((p) => <Chip key={p} title={p} on={text === p} onPress={() => setText(p)} />)}
            </View>
            <Button title="Lob schicken" disabled={busy} onPress={send} />
          </>
        ) : null}
      </Sheet>
    </Screen>
  );
}

const s = StyleSheet.create({
  strong: { fontFamily: F.bold, color: C.text },
  x: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  code: { fontFamily: F.bold, fontSize: 30, color: C.gold, letterSpacing: 4, marginTop: 8 },
  avatar: { width: 56, height: 56, borderRadius: 28, borderWidth: 2, borderColor: C.goldDim },
  name: { fontFamily: F.title, fontSize: 19, color: C.text },
  small: { fontFamily: F.text, fontSize: 14, color: C.dim },
  head: { fontFamily: F.bold, fontSize: 15, color: C.gold, marginTop: 4 },
  dot: { flex: 1, height: 14, borderRadius: 4, maxWidth: 22 },
  iconBtn: { width: 48, height: 48, borderRadius: 12, borderWidth: 1, borderColor: C.line, alignItems: 'center', justifyContent: 'center' },
  sticker: { padding: 6, borderRadius: 14, borderWidth: 2, borderColor: 'transparent' },
  pick: { alignItems: 'center', gap: 4, padding: 8, borderRadius: 14, borderWidth: 2, borderColor: 'transparent' },
});
