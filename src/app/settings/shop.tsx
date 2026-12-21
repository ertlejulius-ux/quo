import { Check, LockKeyhole } from 'lucide-react-native';
import { Pressable, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { StampIcons } from '@/components/QuestStamp';
import { SubScreen } from '@/components/SubScreen';
import { ErrorView, LoadingView } from '@/components/StateViews';
import { useLanguage, useProgress } from '@/hooks/queries';
import { feedback } from '@/lib/haptics';
import { inks, stamps, useEditStyle, usePersonal } from '@/store/style';
import { useColors } from '@/theme';

export default function Shop() {
  const lang = useLanguage() === 'de' ? 'de' : 'en';
  const de = lang === 'de';
  const progress = useProgress();
  const c = useColors();
  const ink = usePersonal('ink');
  const stamp = usePersonal('stamp');
  const edit = useEditStyle();
  const xp = progress.data?.xp_total ?? 0;
  const next = [...inks,...stamps].filter(item => item.xp > xp).sort((a,b) => a.xp-b.xp)[0];
  return <SubScreen title={de ? 'XP-Shop' : 'XP shop'}>
    {progress.isPending ? <LoadingView /> : progress.isError ? <ErrorView error={progress.error} onRetry={() => progress.refetch()} /> : <>
      <View style={{gap: 6}}>
        <AppText variant="display" style={{color:c.accent}}>{xp} XP</AppText>
        <AppText>{de ? 'Deine XP schalten Designs frei. Beim Auswählen behältst du alle Punkte und dein Level.' :
          'Your XP unlock designs. Choosing a style keeps your XP and level intact.'}</AppText>
        {next && <AppText variant="secondary">{de ? 'Noch ' + (next.xp-xp) + ' XP bis ' + next[lang] : (next.xp-xp)+' XP to '+next[lang]}</AppText>}
      </View>
      {(['stamp','ink'] as const).map(key => (
        <View key={key}>
          <AppText variant="heading">{key === 'stamp' ? (de?'Queststempel':'Quest stamps') : (de?'App-Farbe':'App colour')}</AppText>
          {(key==='stamp' ? stamps : inks).map((item,i) => {
            const active = (key==='stamp' ? stamp : ink)===i;
            const locked = xp < item.xp;
            const Icon = StampIcons[i];
            return <Pressable key={i} accessibilityRole="radio" accessibilityState={{checked:active,disabled:locked}}
              disabled={locked} onPress={() => { edit({[key]:i}); feedback('reaction'); }}
              style={{minHeight:62,flexDirection:'row',alignItems:'center',gap:12,borderBottomWidth:0.5,borderColor:c.line}}>
              <View style={{width:38,height:38,borderRadius:19,backgroundColor:key==='ink'?inks[i].color:c.brand,alignItems:'center',justifyContent:'center'}}>
                {key==='stamp' && <Icon size={20} color={c.onDeep} />}
              </View>
              <AppText style={{flex:1}}>{item[lang]}</AppText>
              {active ? <Check size={19} color={c.accent}/> : locked ? <>
                <LockKeyhole size={14} color={c.muted}/><AppText variant="secondary">{item.xp} XP</AppText>
              </> : <AppText variant="secondary">{de?'auswählen':'select'}</AppText>}
            </Pressable>;
          })}
        </View>
      ))}
    </>}
  </SubScreen>;
}
