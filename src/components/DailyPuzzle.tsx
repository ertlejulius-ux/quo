import { feedback } from '@/lib/haptics';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { type ReactNode, useEffect, useState } from 'react';
import { Pressable, useWindowDimensions, View } from 'react-native';

import { useLanguage } from '@/hooks/queries';
import { sudoku } from '@/lib/sudoku';
import { useUserId } from '@/store/session';
import { useColors } from '@/theme';

import { AppText } from './AppText';
import { Button } from './Button';

export function DailyPuzzle({ day, children, onBack }: { day: string; children: ReactNode; onBack: () => void }) {
  const user = useUserId();
  return <Puzzle key={user + day} day={day} onBack={onBack} storageKey={'quo-sudoku-' + user}>{children}</Puzzle>;
}

function Puzzle({ day, storageKey, children, onBack }: { day: string; onBack: () => void; storageKey: string; children: ReactNode }) {
  const c = useColors();
  const { height } = useWindowDimensions();
  const de = useLanguage() === 'de';
  const [{ clues, solution }] = useState(() => sudoku(day));
  const [board, setBoard] = useState(clues);
  const [selected, select] = useState(clues.indexOf(0));
  const [open, show] = useState(false);
  const [done, finish] = useState(false);
  const [failed, fail] = useState(false);
  useEffect(() => {
    let live = true;
    AsyncStorage.getItem(storageKey).then(value => {
      if (live && value === day) { finish(true); }
    }).catch(() => {});
    return () => { live = false; };
  }, [storageKey, day]);

  function enter(n: number) {
    const next = board.slice();
    next[selected] = n;
    setBoard(next);
    if (next.every((v,i) => v === solution[i])) {
      feedback('success');
      finish(true);
      AsyncStorage.setItem(storageKey, day).catch(() => fail(true));
    } else {
      feedback(next.includes(0) ? 'tick' : 'error');
      if (n && next.includes(0)) select(next.indexOf(0));
    }
  }

  if (!open) return <>{children}<Button variant="ghost" title={done ? '✓ mini-sudoku' : de ? 'lieber ein rätsel lösen' : 'solve a puzzle instead'} onPress={() => show(true)} />
    <Button title={de ? 'zurück zur quest' : 'back to quest'} onPress={onBack} /></>;
  return <View style={{ gap: 10, paddingVertical: 4 }}>
    <AppText variant="title">{done ? '✓ ' : ''}mini-sudoku</AppText>
    {done ? <AppText accessibilityLiveRegion="polite">{de ? 'tagesrätsel gelöst!' : 'daily puzzle solved!'}</AppText> : <>
      <AppText>{de ? 'Jede Zahl von 1 bis 4 genau einmal pro Zeile, Spalte und 2×2-Block.' : 'Use 1 to 4 once in each row, column and 2×2 box.'}</AppText>
      <View style={{ width: '100%', maxWidth: Math.max(192, Math.min(320, height - 460)), alignSelf: 'center', gap: 2 }}>
        {[0,1,2,3].map(row => <View key={row} style={{ flexDirection: 'row', gap: 2, marginTop: row === 2 ? 5 : 0 }}>
          {board.slice(row*4,row*4+4).map((value,col) => {
            const i = row*4+col;
            return <Pressable key={i} disabled={!!clues[i]} onPress={() => select(i)}
              accessibilityRole="button" accessibilityState={{ selected: i === selected, disabled: !!clues[i] }}
              accessibilityLabel={de ? 'Zeile '+(row+1)+', Spalte '+(col+1)+', '+(value || 'leer') : 'Row '+(row+1)+', column '+(col+1)+', '+(value || 'empty')}
              style={{ flex: 1, aspectRatio: 1, marginLeft: col === 2 ? 5 : 0, borderRadius: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: selected === i ? c.brand : clues[i] ? c.surface : c.tint }}>
              <AppText variant="title" style={{ color: selected === i ? c.onDeep : clues[i] ? c.text : c.accent }}>{value || ''}</AppText>
            </Pressable>;
          })}
        </View>)}
      </View>
      <View style={{ flexDirection: 'row', gap: 6 }}>
        {[1,2,3,4,0].map(n => <Button cue="none" key={n} style={{ flex: 1, paddingHorizontal: 0 }} variant="secondary" title={n ? String(n) : '⌫'} onPress={() => enter(n)} />)}
      </View>
      {!board.includes(0) && <AppText>{de ? 'Noch nicht ganz. Tippe ein Feld zum Ändern an.' : 'Almost. Tap a cell to change it.'}</AppText>}
    </>}
    <AppText variant="secondary">{failed ? (de ? 'Speichern fehlgeschlagen' : 'Save failed') : de ? 'Nur auf diesem Gerät · ohne XP und Streak' : 'On this device only · no XP or streak credit'}</AppText>
    <Button variant="ghost" title={de ? 'zurück zur quest' : 'back to quest'} onPress={onBack} />
  </View>;
}
