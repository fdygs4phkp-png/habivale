import { router } from 'expo-router';
import { useState } from 'react';
import { Platform, Pressable, Share, View } from 'react-native';
import { dayKey } from '../logic/date.ts';
import { errorText, useAccount } from '../state/account';
import { ParentGate } from '../ui/gate';
import { useStore } from '../state/store';
import { APP_VERSION } from '../version';
import { forceReload, useUpdate } from '../ui/update';
import { ask, Button, Card, Chip, Field, H2, Icon, P, Screen, tell } from '../ui/kit';
import { C } from '../ui/theme';

function download(name: string, text: string) {
  const blob = new Blob([text], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

function pickFile(): Promise<string | null> {
  return new Promise((res) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'application/json,.json';
    input.onchange = () => {
      const f = input.files?.[0];
      if (!f) return res(null);
      f.text().then(res, () => res(null));
    };
    input.click();
  });
}

export default function Settings() {
  const store = useStore();
  const { state } = store;
  const account = useAccount();
  const [name, setName] = useState(state.profileName);
  const [pro, setPro] = useState('');
  const [busy, setBusy] = useState(false);
  const upd = useUpdate();

  const exportNow = async () => {
    const json = store.exportJson();
    const file = `habivale-backup-${dayKey()}.json`;
    if (Platform.OS === 'web') download(file, json);
    else await Share.share({ title: file, message: json });
  };

  const importNow = async () => {
    if (Platform.OS !== 'web') return tell('Bald', 'Auf dem iPhone und iPad kommt das Einspielen mit dem Konto (nächste Phase).');
    const text = await pickFile();
    if (!text) return;
    if (!(await ask('Backup einspielen?', 'Alles, was jetzt auf diesem Gerät ist, wird durch das Backup ersetzt.', 'Einspielen'))) return;
    const ok = store.importJson(text);
    tell(ok ? 'Fertig' : 'Das ging nicht', ok ? 'Das Backup wurde eingespielt.' : 'Diese Datei ist kein Habivale-Backup.');
  };

  return (
    <Screen
      title="Einstellungen"
      right={
        <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} accessibilityRole="button" accessibilityLabel="Schließen" style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="close" color={C.dim} />
        </Pressable>
      }
    >
      <Card onPress={() => router.push('/konto')} label="Konto öffnen">
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Icon name={account.status === 'none' ? 'account-outline' : 'account-check-outline'} color={C.gold} size={28} />
          <View style={{ flex: 1 }}>
            <H2>Konto</H2>
            <P dim>{account.status === 'none' ? 'Kein Konto – Daten nur auf diesem Gerät' : account.email + (account.status === 'locked' ? ' (gesperrt)' : '')}</P>
          </View>
          <Icon name="chevron-right" color={C.dim} />
        </View>
      </Card>

      {!account.isChild ? (
        <Card onPress={() => router.push('/familie')} label="Familienkonto öffnen">
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Icon name="home-heart" color={C.gold} size={28} />
            <View style={{ flex: 1 }}>
              <H2>Familienkonto</H2>
              <P dim>{state.family?.role === 'parent' ? `${state.family.children.length} ${state.family.children.length === 1 ? 'Kinderprofil' : 'Kinderprofile'}` : 'Kinderprofile anlegen und Geräte verbinden'}</P>
            </View>
            <Icon name="chevron-right" color={C.dim} />
          </View>
        </Card>
      ) : null}

      <Card>
        <H2>Dein Name</H2>
        <Field label="Vorname oder Spitzname" value={name} onChangeText={setName} maxLength={30} />
        <Button title="Speichern" kind="ghost" onPress={() => store.setName(name)} disabled={!name.trim() || name.trim() === state.profileName} />
      </Card>

      <Card>
        <H2>App aktualisieren</H2>
        <P dim>{upd.latest ? `Eine neue Version ist da: ${upd.latest} (du hast ${APP_VERSION}).` : `Du hast Version ${APP_VERSION}.`} Wenn etwas Neues noch nicht zu sehen ist, lädt dieser Knopf die App frisch. Deine Daten bleiben dabei erhalten.</P>
        <Button title="Jetzt aktualisieren" icon="refresh" kind={upd.latest ? 'main' : 'ghost'} onPress={() => void forceReload()} />
      </Card>

      {account.isChild ? <ParentGate what="Premium, Backup und Löschen sind für Eltern.">{grown()}</ParentGate> : grown()}
    </Screen>
  );

  function codeField(label: string) {
    return (
      <>
        <Field label={label} value={pro} onChangeText={setPro} autoCapitalize="characters" placeholder="HV-XXXX-XXXX" />
        <Button
          title={busy ? 'Einen Moment …' : 'Einlösen'}
          icon="star-outline"
          disabled={!pro.trim() || busy}
          onPress={async () => {
            setBusy(true);
            try {
              const until = await account.redeemPremium(pro);
              setPro('');
              tell('Premium ist an', `Viel Freude mit allem, was jetzt dazukommt! Gültig bis ${new Date(until).toLocaleDateString('de-DE')}.`);
            } catch (e) {
              tell('Das ging nicht', errorText(e));
            } finally {
              setBusy(false);
            }
          }}
        />
      </>
    );
  }

  function grown() {
    return (
      <>
      {account.isAdmin ? (
        <Card onPress={() => router.push('/codes')} label="Premium-Codes verwalten">
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Icon name="ticket-confirmation-outline" color={C.gold} size={28} />
            <View style={{ flex: 1 }}>
              <H2>Premium-Codes</H2>
              <P dim>Nur für Betreiber: Codes für Testfamilien erstellen und verfolgen</P>
            </View>
            <Icon name="chevron-right" color={C.dim} />
          </View>
        </Card>
      ) : null}
      <Card>
        <H2>Premium</H2>
        {state.family?.role === 'child' ? (
          <P dim>{state.premium ? 'Premium ist an – das gehört zum Premium deiner Eltern.' : 'Premium gilt für die ganze Familie. Wenn deine Eltern Premium haben, ist es hier von selbst an.'}</P>
        ) : state.premium ? (
          <>
            <P dim>
              Premium ist an{state.premiumUntil ? ` bis ${new Date(state.premiumUntil).toLocaleDateString('de-DE')}` : ''}.{state.family?.role === 'parent' ? ' Es gilt auch für eure Kinderprofile.' : ''} Deine Daten bleiben immer erhalten, auch wenn Premium endet.
            </P>
            {!state.premiumUntil ? <Chip title="Zurück zu Kostenlos (zum Ausprobieren)" on={false} onPress={() => store.setPremium(false)} /> : null}
            {account.status !== 'none' ? codeField('Weiteren Code einlösen (verlängert Premium)') : null}
          </>
        ) : (
          <>
            <P dim>
              {state.premiumUntil ? `Dein Premium ist am ${new Date(state.premiumUntil).toLocaleDateString('de-DE')} abgelaufen. Alles, was du gemacht hast, bleibt erhalten. ` : ''}
              Mit Premium: bis zu 12 Gewohnheiten, die ganze Waldhüter-Saga, das Tagebuch, der wachsende Wolf, das Refugium, Kleidung und Sammlung – für die ganze Familie.
            </P>
            {account.status === 'none' ? (
              <>
                <P dim>Hast du einen Premium-Code? Zum Einlösen brauchst du ein Konto – dann gilt Premium auch auf deinen anderen Geräten.</P>
                <Button title="Konto anlegen oder anmelden" kind="ghost" icon="account-outline" onPress={() => router.push('/konto')} />
              </>
            ) : codeField('Premium-Code')}
          </>
        )}
      </Card>

      {!account.isChild ? (
        <Card>
          <H2>Kinder-Modus ansehen (Testversion)</H2>
          <P dim>Für Kinderprofile von 8 bis 11 Jahren schaltet sich der Kinder-Modus von selbst ein: größere Schrift, einfache Tagebuchfragen, Vorlagen mit Bildern. Hier kannst du ihn zum Ausprobieren ansehen.</P>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Chip title="Kinder-Modus" on={state.kidPreview} onPress={() => store.setKidPreview(true)} />
            <Chip title="Normal" on={!state.kidPreview} onPress={() => store.setKidPreview(false)} />
          </View>
        </Card>
      ) : null}

      <Card>
        <H2>Backup</H2>
        <P dim>Speichere alles als Datei, zum Beispiel bevor du die Browser-Daten löschst. Die Datei ist nicht verschlüsselt – bewahre sie gut auf.</P>
        <Button title="Backup herunterladen" icon="download" onPress={exportNow} />
        <Button title="Backup einspielen" kind="ghost" icon="upload" onPress={importNow} />
      </Card>

      <Card>
        <H2>Testdaten</H2>
        <Button
          title="Alle Daten auf diesem Gerät löschen"
          kind="danger"
          icon="trash-can-outline"
          onPress={async () => {
            if (!(await ask('Alles löschen?', 'Gewohnheiten, Haken, Gläser, Tagebuch, Ziele und Trophäen auf diesem Gerät werden gelöscht.' + (account.status !== 'none' ? ' Du wirst dabei abgemeldet; dein Konto bleibt erhalten.' : ''), 'Alles löschen'))) return;
            if (account.status !== 'none') await account.logout();
            store.resetAll();
          }}
        />
      </Card>

      <P dim style={{ textAlign: 'center' }}>Habivale Testversion {APP_VERSION} · © 2026 eWolfe GbR</P>
      </>
    );
  }
}
