// Adventskalender: 24 Türchen in fester, gemischter Reihenfolge. Heute und alle Tage davor lassen sich öffnen.
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ADVENT, ADVENT_GRID, ADVENT_KIND_NAME, adventDayOf, adventKey, adventOpened, adventUnlocked, adventVisible, adventYear } from '../logic/advent.ts';
import { useStore } from '../state/store';
import { ITEM_IMG, MENTOR_POSE, WOLF_HAPPY } from '../ui/images';
import { Button, Card, Icon, P, Screen, Sheet, useLayout } from '../ui/kit';
import { useMode } from '../ui/mode';
import { C, F } from '../ui/theme';

const picOf = (p: string) => (p === 'ylva' ? MENTOR_POSE.joy : p === 'fenrir' ? WOLF_HAPPY[2] : ITEM_IMG[p]);

export default function Advent() {
  const { state, today, openDoor, ready } = useStore();
  const { tablet } = useLayout();
  const { kid } = useMode();
  const [shown, setShown] = useState<number | null>(null);
  if (!ready) return <View style={{ flex: 1, backgroundColor: C.bg }} />;

  const year = adventYear(today);
  const unlocked = adventUnlocked(today);
  const todayDoor = adventDayOf(today);
  const opened = (n: number) => adventOpened(state.advent, year, n);
  const count = ADVENT.filter((_, i) => opened(i + 1)).length;
  const cols = tablet ? 6 : 4;

  const tap = (n: number) => {
    if (n > unlocked) return;
    openDoor(adventKey(year, n));
    setShown(n);
  };
  const door = shown ? ADVENT[shown - 1] : null;

  return (
    <Screen
      title="Adventskalender"
      sub={`Ylvas Türchen · ${count} von 24 geöffnet`}
      right={
        <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} accessibilityRole="button" accessibilityLabel="Zurück" style={s.back}>
          <Icon name="close" color={C.dim} />
        </Pressable>
      }
    >
      {!adventVisible(today) ? (
        <Card>
          <P dim>Der Adventskalender kommt am 1. Dezember wieder.</P>
        </Card>
      ) : (
        <>
          <P dim>
            {todayDoor && !opened(todayDoor)
              ? `Heute ist Türchen ${todayDoor} dran. Hast du einen Tag verpasst? Kein Problem – ältere Türchen kannst du jederzeit nachholen.`
              : 'Jeden Tag bis Heiligabend öffnet sich ein neues Türchen. Verpasste kannst du nachholen.'}
          </P>
          <View style={s.grid}>
            {ADVENT_GRID.map((n) => {
              const isOpen = opened(n);
              const can = n <= unlocked;
              const isToday = n === todayDoor;
              return (
                <Pressable
                  key={n}
                  onPress={() => tap(n)}
                  accessibilityRole="button"
                  aria-disabled={!can}
                  accessibilityLabel={can ? (isOpen ? `Türchen ${n}: ${ADVENT[n - 1].title}` : `Türchen ${n} öffnen`) : `Türchen ${n}, noch zu`}
                  style={[s.door, { width: `${100 / cols - 2}%` }, isOpen && s.doorOpen, isToday && !isOpen && s.doorToday, !can && { opacity: 0.45 }]}
                >
                  {isOpen ? (
                    <Image source={picOf(ADVENT[n - 1].pic)} style={s.doorPic} contentFit="contain" />
                  ) : (
                    <Text style={[s.num, kid && { fontSize: 30 }]}>{n}</Text>
                  )}
                  {isOpen ? <Text style={s.numSmall}>{n}</Text> : !can ? <Icon name="lock-outline" size={14} color={C.dim} /> : null}
                </Pressable>
              );
            })}
          </View>
        </>
      )}

      <Sheet visible={!!door} onClose={() => setShown(null)} title={door ? `Türchen ${shown}` : ''}>
        {door ? (
          <>
            <View style={{ alignItems: 'center' }}>
              <Image source={picOf(door.pic)} style={{ width: 140, height: 140 }} contentFit="contain" accessibilityLabel="" />
            </View>
            <Text style={s.kind}>{ADVENT_KIND_NAME[door.kind]}</Text>
            <Text style={[s.title, kid && { fontSize: 24 }]}>{door.title}</Text>
            <P style={kid ? { fontSize: 19, lineHeight: 27 } : undefined}>{door.text}</P>
            <Button title="Schön!" icon="star-four-points-outline" onPress={() => setShown(null)} />
          </>
        ) : null}
      </Sheet>
    </Screen>
  );
}

const s = StyleSheet.create({
  back: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 10 },
  door: { aspectRatio: 1, backgroundColor: C.violet, borderRadius: 14, borderWidth: 1, borderColor: C.goldDim, alignItems: 'center', justifyContent: 'center', gap: 2, padding: 6 },
  doorOpen: { backgroundColor: C.card, borderColor: C.line },
  doorToday: { borderColor: C.gold, borderWidth: 2, backgroundColor: C.cardHi },
  doorPic: { width: '78%', height: '70%' },
  num: { fontFamily: F.title, fontSize: 26, color: C.gold },
  numSmall: { fontFamily: F.bold, fontSize: 12, color: C.dim },
  kind: { fontFamily: F.bold, fontSize: 14, color: C.mint, textAlign: 'center' },
  title: { fontFamily: F.title, fontSize: 20, color: C.gold, textAlign: 'center' },
});
