import { Check, LockKeyhole } from 'lucide-react-native';
import { View } from 'react-native';
import { Pressable } from '@/components/Pressable';
import { useTranslation } from 'react-i18next';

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
  const { t } = useTranslation();
  const progress = useProgress();
  const c = useColors();
  const ink = usePersonal('ink');
  const stamp = usePersonal('stamp');
  const edit = useEditStyle();
  const xp = progress.data?.xp_total ?? 0;
  const next = [...inks,...stamps].filter(item => item.xp > xp).sort((a,b) => a.xp-b.xp)[0];
  return <SubScreen title={t('shop.title')}>
    {progress.isPending ? <LoadingView /> : progress.isError ? <ErrorView error={progress.error} onRetry={() => progress.refetch()} /> : <>
      <View style={{gap: 6}}>
        <AppText variant="display" style={{color:c.accent}}>{xp} XP</AppText>
        <AppText>{t('shop.intro')}</AppText>
        {next && <AppText variant="secondary">{t('shop.remaining', { count: next.xp - xp, name: next[lang] })}</AppText>}
      </View>
      {(['stamp','ink'] as const).map(key => (
        <View key={key}>
          <AppText variant="heading">{t(key === 'stamp' ? 'shop.stamps' : 'shop.colours')}</AppText>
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
              </> : <AppText variant="secondary">{t('shop.select')}</AppText>}
            </Pressable>;
          })}
        </View>
      ))}
    </>}
  </SubScreen>;
}
