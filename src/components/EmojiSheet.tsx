import { useMemo, useState } from 'react';
import { FlatList, Modal, Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import type { FeedEmoji } from '@/api/types';
import { useLanguage } from '@/hooks/queries';
import emoji from '@/lib/emojis.json';
import { usePersonal } from '@/store/style';
import { useColors } from '@/theme';
import { AppText } from './AppText';
import { Button } from './Button';
import { TextField } from './TextField';

const categories = [...new Set(emoji.map(r=>r[1]))];
const icons = ['😀','👋','🐻','🍎','🚲','⚽','💡','🔣','🏁'];
const translations:Record<string,string> = {
  herz:'heart', lachen:'laugh', tränen:'tears', feuer:'fire', daumen:'thumb', hand:'hand', liebe:'love',
  katze:'cat', hund:'dog', sonne:'sun', stern:'star', blume:'flower', flagge:'flag', kuss:'kiss', party:'party',
};
type Props = { selected?:string; reactions?:FeedEmoji[]; onSelect:(emoji:string)=>void; close:()=>void };

export function EmojiSheet({ selected, reactions, onSelect, close }:Props) {
  const de = useLanguage()==='de';
  const colors = useColors();
  const quick = usePersonal('quick');
  const [search, setSearch] = useState('');
  const [group, setGroup] = useState('');
  const columns = Math.max(4, Math.floor((Math.min(useWindowDimensions().width,540)-32)/48));
  const results = useMemo(() => {
    const term = search.trim().toLowerCase();
    return emoji.filter(([glyph,category,label]) => term
      ? glyph.includes(term) || label.includes(translations[term] ?? term)
      : !group || group===category);
  }, [search,group]);
  const choose = (glyph:string) => { close(); onSelect(glyph); };
  const button = (glyph:string, label?:string) => (
    <Pressable key={glyph} accessibilityRole="button" accessibilityLabel={label ?? glyph}
      accessibilityState={{selected:glyph===selected}} onPress={()=>choose(glyph)}
      style={{width:48,height:48,alignItems:'center',justifyContent:'center',borderRadius:24,
        backgroundColor:glyph===selected?colors.tint:'transparent'}}>
      <Text maxFontSizeMultiplier={1.2} style={{fontSize:26}}>{glyph}</Text>
    </Pressable>
  );
  return <Modal visible animationType="slide" presentationStyle="pageSheet" onRequestClose={close}>
    <SafeAreaView style={{flex:1,backgroundColor:colors.bg}}>
      <View style={{flex:1,alignSelf:'center',width:'100%',maxWidth:540,paddingHorizontal:16,gap:8}}>
        <View style={{flexDirection:'row',justifyContent:'space-between',alignItems:'center'}}>
          <AppText variant="heading">{reactions ? (de?'Reaktionen':'Reactions') : (de?'Schnellreaktion':'Quick reaction')}</AppText>
          <Button title={de?'Fertig':'Done'} variant="ghost" onPress={close} />
        </View>
        <View><ScrollView horizontal showsHorizontalScrollIndicator={false}>
          {[...new Set([quick,'❤️','😂','🔥','👏','😮','🥹','👍',...(reactions??[]).map(r=>r.glyph)])].map(g=>button(g))}
        </ScrollView></View>
        {reactions && reactions.length>0 && <View><ScrollView horizontal>
          {reactions.map(r=><Pressable key={r.glyph} accessibilityRole="button" onPress={()=>choose(r.glyph)}
            style={{padding:12,borderRadius:22,backgroundColor:r.mine?colors.tint:'transparent'}}>
            <AppText>{r.glyph} {r.total}{r.mine?' ✓':''}</AppText>
          </Pressable>)}
        </ScrollView></View>}
        <TextField label={de?'Emoji oder Suchwort':'Emoji or keyword'} value={search} onChangeText={setSearch}
          placeholder={de?'z. B. 🔥, Herz, smile':'e.g. 🔥, heart, smile'} autoCorrect={false} clearButtonMode="always"/>
        <View><ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          {['',...categories].map((cat,i)=><Pressable key={cat} accessibilityRole="button"
            accessibilityLabel={cat || (de?'Alle':'All')} onPress={()=>{setSearch('');setGroup(cat);}}
            style={{minWidth:46,padding:12,alignItems:'center',borderRadius:22,backgroundColor:cat===group?colors.tint:'transparent'}}>
            <AppText>{i ? icons[i-1] : de?'Alle':'All'}</AppText>
          </Pressable>)}
        </ScrollView></View>
        <FlatList key={columns+group+search} numColumns={columns} keyboardShouldPersistTaps="handled"
          data={results} keyExtractor={row=>row[0]} renderItem={({item})=>button(item[0],item[2])}
          initialNumToRender={12} windowSize={4} getItemLayout={(_,i)=>({length:48,offset:48*i,index:i})}
          ListEmptyComponent={<AppText>{de?'Kein Treffer. Füge ein Emoji ein.':'No match. Paste an emoji.'}</AppText>} />
      </View>
    </SafeAreaView>
  </Modal>;
}
