import { feedback } from '@/lib/haptics';
import { useQuery } from '@tanstack/react-query';
import * as Crypto from 'expo-crypto';
import { Plus, X } from 'lucide-react-native';
import { Image } from 'expo-image';
import { IconButton } from './IconButton';
import { StoryCamera, StoryPreview, type Pair } from './StoryCamera';
import { useEffect, useState } from 'react';
import { Alert, Modal, Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { mediaBytes } from '@/api/storage';
import { useLanguage } from '@/hooks/queries';
import { supabase } from '@/lib/supabase';
import { useUserId } from '@/store/session';
import { useColors } from '@/theme';
import { AppText } from './AppText';
import { Button } from './Button';

type Story = { id:string; author:string; display_name:string; media:string; selfie:string; expires_at:string };

async function clearExpired() {
  const { data } = await supabase.rpc('my_expired_story_files');
  if (!data?.length) return;
  const rows = data as Pick<Story,'id'|'media'|'selfie'>[];
  const { error } = await supabase.storage.from('stories').remove(rows.flatMap(r=>[r.media,r.selfie]));
  if (!error) await supabase.rpc('forget_expired_stories',{p_ids:rows.map(r=>r.id)});
}
function Thumbnail({row,viewer}:{row:Story;viewer?:string|null}) {
  const c = useColors();
  const thumb = useQuery({queryKey:['story-thumb',viewer,row.id],staleTime:240000,gcTime:0,retry:false,
    queryFn:async()=>{
      const ttl=Math.min(300,Math.floor((Date.parse(row.expires_at)-Date.now())/1000));
      if(ttl<1) return null;
      const {data}=await supabase.storage.from('stories').createSignedUrl(row.selfie,ttl);
      return data?.signedUrl ?? null;
    }});
  return <View style={{borderRadius:30,width:60,height:60,borderWidth:2,borderColor:c.accent,justifyContent:'center',alignItems:'center'}}>
    {thumb.data ? <Image source={thumb.data} cachePolicy="none" style={{width:50,height:50,borderRadius:25}} /> : <AppText>{row.display_name?.[0]}</AppText>}
  </View>;
}

export function Stories() {
  const de = useLanguage() === 'de';
  const c = useColors();
  const user = useUserId();
  const [busy, setBusy] = useState(false);
  const [pair, display] = useState<Pair>();
  const [current, select] = useState<Story>();
  const [creating, setCreating] = useState(false);
  const [now, tick] = useState(() => Date.now());
  useQuery({queryKey:['story-cleanup',user], enabled:!!user, staleTime:3600000, refetchInterval:3600000,
    queryFn:async () => { await clearExpired(); return true; }});
  const feed = useQuery({ queryKey:['stories',user], enabled:!!user, refetchInterval:60000, retry:1, queryFn:async () => {
    const {data,error} = await supabase.rpc('story_feed');
    if (error) throw error;
    return data as Story[];
  }});
  function close() { display(undefined); select(undefined); setCreating(false); }
  useEffect(() => {
    const id = setInterval(() => tick(Date.now()), 10000);
    return () => clearInterval(id);
  }, []);
  useEffect(() => {
    if (!current) return;
    const id = setTimeout(close, Math.max(0,Date.parse(current.expires_at)-Date.now()));
    return () => clearTimeout(id);
  }, [current]);
  async function run(action:()=>Promise<void>) {
    if (busy) return;
    setBusy(true);
    try { await action(); }
    catch { Alert.alert(de ? 'Story konnte nicht verarbeitet werden. Bitte versuche es erneut.' : 'Story unavailable. Please try again.'); }
    finally { setBusy(false); }
  }
  const bucket = supabase.storage.from('stories');
  async function publish(pair:Pair) {
    if (!user) return;
    const uploaded:string[] = [];
    async function put(uri:string,ext:string,type:string) {
      const path=user+'/'+Crypto.randomUUID()+'.'+ext;
      const {error}=await bucket.upload(path,await mediaBytes(uri),{contentType:type});
      if (error) throw error;
      uploaded.push(path);
      return path;
    }
    const mov = pair.mov || /\.mov$/i.test(pair.main);
    try {
      const media=pair.video ? await put(pair.main,mov?'mov':'mp4',mov?'video/quicktime':'video/mp4') : await put(pair.main,'jpg','image/jpeg');
      const face=await put(pair.face,'jpg','image/jpeg');
      const {error}=await supabase.rpc('publish_story',{p_media:media,p_selfie:face});
      if (error) throw error;
    } catch(error) {
      if (uploaded.length) await bucket.remove(uploaded);
      throw error;
    }
    feedback('success');
    close(); await feed.refetch();
  }
  async function view(row:Story) {
    const ttl = Math.min(300,Math.floor((Date.parse(row.expires_at)-new Date().getTime())/1000));
    if (ttl<1) { await feed.refetch(); return; }
    const {data,error}=await bucket.createSignedUrls([row.media,row.selfie],ttl);
    if (error || !data[0]?.signedUrl || !data[1]?.signedUrl) throw Error();
    select(row); display({main:data[0].signedUrl,face:data[1].signedUrl,video:!row.media.endsWith('.jpg')});
  }
  async function remove() {
    if (!current || current.author!==user) return;
    const {error}=await supabase.rpc('remove_story',{p_id:current.id});
    if (error) throw error;
    await bucket.remove([current.media,current.selfie]);
    close(); await feed.refetch();
  }
  const active = feed.data?.filter(s=>Date.parse(s.expires_at)>now) ?? [];
  const index = active.findIndex(s=>s.id===current?.id);
  const next = index>=0 && active[index+1];
  return <>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{gap:10,alignItems:'center'}}>
      <Pressable accessibilityRole="button" disabled={busy} onPress={()=>{feedback('tap');setCreating(true);}} style={{alignItems:'center',gap:5}}>
        <View style={{width:60,height:60,borderRadius:30,borderWidth:1,borderColor:c.line,backgroundColor:c.tint,alignItems:'center',justifyContent:'center'}}>
          <Plus size={25} color={c.accent}/>
        </View>
        <AppText variant="label">{de?'Deine Story':'Your story'}</AppText>
      </Pressable>
      {feed.isError && <Pressable onPress={()=>feed.refetch()}><AppText variant="secondary">{de?'Erneut laden':'Retry'}</AppText></Pressable>}
      {active.map(row=><Pressable accessibilityRole="button" disabled={busy} key={row.id} onPress={()=>run(()=>view(row))} style={{alignItems:'center',width:68,gap:5}}>
        <Thumbnail row={row} viewer={user}/>
        <AppText variant="label" numberOfLines={1}>{row.display_name}</AppText>
      </Pressable>)}
    </ScrollView>
    <Modal visible={creating || !!pair} onRequestClose={()=>{if(!busy)close();}} animationType="slide">
      {creating ? <StoryCamera busy={busy} onClose={close} onPost={value=>run(()=>publish(value))}/> :
      <SafeAreaView style={{flex:1,backgroundColor:c.bg}}>
        <View style={{flex:1,width:'100%',maxWidth:560,alignSelf:'center',paddingHorizontal:14,gap:12}}>
          <View style={{flexDirection:'row',alignItems:'center',gap:12}}>
            <AppText variant="heading" numberOfLines={1} style={{flex:1}}>{current?.display_name}</AppText>
            {index>=0 && <AppText variant="secondary">{index+1} / {active.length}</AppText>}
            <IconButton icon={<X color={c.text} size={22}/>} accessibilityLabel={de?'Schließen':'Close'} onPress={close} disabled={busy}/>
          </View>
          {pair && <StoryPreview key={current?.id} pair={pair}/>}
          <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between'}}>
            {current?.author===user && <Button title={de?'Löschen':'Delete'} variant="danger" disabled={busy} onPress={()=>Alert.alert(de?'Story löschen?':'Delete story?',undefined,[{text:de?'Abbrechen':'Cancel',style:'cancel'},{text:de?'Löschen':'Delete',style:'destructive',onPress:()=>run(remove)}])}/>}
            {index>0 && <Button title={de?'Zurück':'Back'} variant="ghost" disabled={busy} onPress={()=>run(()=>view(active[index-1]))}/>}
            <Button title={next?(de?'Weiter':'Next'):de?'Fertig':'Done'} loading={busy} onPress={()=>next?run(()=>view(next)):close()}/>
          </View>
        </View>
      </SafeAreaView>}
    </Modal>
  </>;
}
