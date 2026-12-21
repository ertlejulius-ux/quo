import { CameraView, useCameraPermissions } from 'expo-camera';
import { File } from 'expo-file-system';
import { Image } from 'expo-image';
import * as Picker from 'expo-image-picker';
import { useVideoPlayer, VideoView } from 'expo-video';
import { Images, X } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { Alert, Linking, Platform, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { resizeImage } from '@/api/storage';
import { useLanguage } from '@/hooks/queries';
import { feedback } from '@/lib/haptics';
import { usePersonal } from '@/store/style';
import { useColors } from '@/theme';
import { AppText } from './AppText';
import { Button } from './Button';
import { IconButton } from './IconButton';

type Main = { main:string; video:boolean; mov?:boolean };
export type Pair = Main & { face:string };

function Clip({uri}:{uri:string}) {
  const muted = usePersonal('muted');
  const player = useVideoPlayer(uri, p => { p.loop=true; p.muted=muted; p.play(); });
  return <VideoView style={StyleSheet.absoluteFill} player={player} contentFit="cover" nativeControls />;
}

export function StoryPreview({pair}:{pair:Pair}) {
  const [swap,setSwap] = useState(false);
  const de = useLanguage()==='de';
  return <View style={styles.preview}>
    {pair.video ? <Clip uri={pair.main}/> :
      <Image source={swap?pair.face:pair.main} cachePolicy="none" style={StyleSheet.absoluteFill} contentFit="cover" />}
    <Pressable disabled={pair.video} accessibilityRole={pair.video?'image':'button'}
      accessibilityLabel={pair.video?'Selfie':de?'Fotos tauschen':'Swap photos'}
      onPress={()=>setSwap(v=>!v)} style={styles.inset}>
      <Image cachePolicy="none" source={swap?pair.main:pair.face} style={{flex:1}} contentFit="cover"/>
    </Pressable>
  </View>;
}

type Props = { busy:boolean; onClose:()=>void; onPost:(pair:Pair)=>void };
export function StoryCamera({busy,onClose,onPost}:Props) {
  const de = useLanguage()==='de';
  const c = useColors();
  const camera = useRef<CameraView>(null);
  const [permission,request,refresh] = useCameraPermissions();
  const [step,go] = useState<'scene'|'selfie'|'preview'>('scene');
  const [media,setMedia] = useState<Main>();
  const [face,setFace] = useState('');
  const [video,chooseVideo] = useState(false);
  const [ready,setReady] = useState(false);
  const [failed,setFailed] = useState(false);
  const [working,setWorking] = useState(false);
  const [recording,record] = useState(false);
  const [elapsed,seconds] = useState(0);
  const front = step==='selfie';
  const movie = !front && video;
  const pair = media && face ? {...media,face} : undefined;
  const locked = working || busy;
  const label = front ? 'Selfie' : movie ? 'Video' : de?'Foto':'Photo';
  useEffect(()=>{
    if (!recording) return;
    const id=setInterval(()=>seconds(n=>Math.min(n+1,15)),1000);
    return ()=>clearInterval(id);
  },[recording]);

  function change(next:typeof step) {
    setReady(false);
    setFailed(false);
    go(next);
  }
  async function capture(gallery=false) {
    if (recording) { camera.current?.stopRecording(); return; }
    if (locked || (!gallery && !ready)) return;
    setWorking(true);
    try {
      let uri:string | undefined;
      let isVideo=false;
      let mov=false;
      if (gallery) {
        const picked=await Picker.launchImageLibraryAsync({mediaTypes:front?['images']:['images','videos'],videoMaxDuration:15});
        if (picked.canceled) return;
        const asset=picked.assets[0];
        uri=asset.uri;
        isVideo=asset.type==='video';
        mov=asset.mimeType==='video/quicktime';
        if (isVideo && (!asset.duration || asset.duration>15000 ||
          (asset.fileSize ?? (Platform.OS==='web'?Infinity:new File(uri).size))>25*1024*1024 ||
          (asset.mimeType && !['video/quicktime','video/mp4'].includes(asset.mimeType)))) {
          Alert.alert(de?'MP4 oder MOV bis 15 Sekunden und 25 MB wählen.':'Choose an MP4 or MOV up to 15 seconds and 25 MB.');
          return;
        }
      } else if (movie) {
        seconds(0); record(true); feedback('start');
        uri=(await camera.current?.recordAsync({maxDuration:15,maxFileSize:24*1024*1024}))?.uri;
        isVideo=true;
      } else {
        uri=(await camera.current?.takePictureAsync({quality:0.85}))?.uri;
      }
      if (!uri) throw Error();
      if (front) {
        setFace(await resizeImage(uri,480));
        change('preview');
      } else {
        setMedia({main:isVideo?uri:await resizeImage(uri,1200),video:isVideo,mov});
        change(face?'preview':'selfie');
      }
      feedback('tap');
    } catch {
      Alert.alert(de?'Aufnahme fehlgeschlagen. Versuche es erneut.':'Capture failed. Try again.');
    } finally { record(false); setWorking(false); }
  }
  async function enable() {
    if ((await refresh()).granted) return;
    if (permission?.canAskAgain) await request();
    else if (Platform.OS!=='web') await Linking.openSettings();
    else Alert.alert(de?'Erlaube die Kamera in den Browsereinstellungen.':'Allow the camera in browser settings.');
  }
  const viewer = step==='preview' && pair;
  return <SafeAreaView style={{flex:1,backgroundColor:c.canvas}}>
    <View style={styles.frame}>
      <View style={styles.row}>
        <IconButton plain disabled={locked} icon={<X color="white" size={23}/>} accessibilityLabel={de?'Schließen':'Close'} onPress={onClose}/>
        <View style={[styles.track,{backgroundColor:'white'}]}/>
        <View style={[styles.track,{backgroundColor:step==='scene'?'#ffffff50':'white'}]}/>
        <AppText variant="label" style={styles.light}>{viewer?'✓':front?'2 / 2':'1 / 2'}</AppText>
      </View>
      {viewer ? <StoryPreview pair={viewer}/> : <View style={styles.preview}>
        {permission?.granted && !failed ?
          <CameraView key={front?'front':movie?'video':'photo'} style={StyleSheet.absoluteFill}
            ref={camera} mode={movie?'video':'picture'} mute videoQuality="720p"
            mirror={front} facing={front?'front':'back'} onCameraReady={()=>setReady(true)}
            onMountError={()=>{setFailed(true);setReady(false);}} accessibilityLabel={label}/> :
          <Button title={failed?(de?'Erneut versuchen':'Try again'):de?'Kamera erlauben':'Allow camera'} variant="light"
            onPress={()=>failed?setFailed(false):void enable()} />}
        {front && media && !media.video && <Image source={media.main} style={styles.inset} />}
      </View>}
      {viewer ? <>
        <AppText style={styles.light}>{de?'Für Freunde · 24 Stunden':'Friends only · 24 hours'}</AppText>
        <View style={styles.row}>
          <Button variant="ghostLight" title={de?(viewer.video?'Video neu':'Foto neu'):'Retake scene'} disabled={busy} onPress={()=>{chooseVideo(viewer.video && Platform.OS!=='web');change('scene');}}/>
          <Button variant="ghostLight" title={de?'Selfie neu':'Retake selfie'} disabled={busy} onPress={()=>change('selfie')}/>
        </View>
        <Button title={de?'Story posten':'Post story'} loading={busy} onPress={()=>onPost(viewer)}/>
      </> : <>
        <View style={styles.row}>
          {front || recording || Platform.OS==='web' ?
            <AppText style={styles.light}>{recording?elapsed+' / 15 s':label}</AppText> :
            [false,true].map(v=><Pressable key={String(v)} disabled={locked} accessibilityRole="button"
              accessibilityState={{selected:video===v}} style={{padding:12}}
              onPress={()=>{if(v!==video){setReady(false);chooseVideo(v);feedback('tick');}}}>
              <AppText variant="bodyStrong" style={{color:v===video?'white':'#aaa'}}>{v?'Video':de?'Foto':'Photo'}</AppText>
            </Pressable>)}
        </View>
        <AppText variant="secondary" style={styles.light}>{movie?(de?'15 Sekunden · ohne Ton':'15 seconds · silent'):front?(de?'Jetzt dein Selfie':'Now your selfie'):(de?'Für Freunde · 24 Stunden':'Friends only · 24 hours')}</AppText>
        <View style={[styles.row,{justifyContent:'space-around'}]}>
          <IconButton plain disabled={locked} accessibilityLabel={de?'Galerie':'Library'} icon={<Images size={24} color="white"/>} onPress={()=>capture(true)}/>
          <Pressable accessibilityRole="button" accessibilityLabel={recording?'Stop':label}
            disabled={!recording && (locked || !ready)} style={[styles.shutter,!ready && {opacity:0.35}]} onPress={()=>capture()}>
            <View style={{width:recording?30:60,aspectRatio:1,borderRadius:recording?8:30,backgroundColor:movie?'#FF5245':'white'}}/>
          </Pressable>
          <Pressable accessibilityRole="button" disabled={locked || (!pair && !front)}
            onPress={()=>change(pair?'preview':'scene')} style={{minWidth:44,minHeight:44,justifyContent:'center'}}>
            <AppText style={styles.light}>{pair || front ? (de?'zurück':'back'):''}</AppText>
          </Pressable>
        </View>
      </>}
    </View>
  </SafeAreaView>;
}

const styles=StyleSheet.create({
  frame:{flex:1,maxWidth:560,width:'100%',alignSelf:'center',paddingHorizontal:14,paddingBottom:8,gap:8},
  preview:{flex:1,overflow:'hidden',borderRadius:24,justifyContent:'center',alignItems:'center',backgroundColor:'#222'},
  row:{flexDirection:'row',alignItems:'center',justifyContent:'center',gap:10,minHeight:44},
  track:{flex:1,height:3,borderRadius:2},
  light:{color:'white',textAlign:'center'},
  inset:{position:'absolute',top:14,right:14,width:'28%',aspectRatio:0.8,borderRadius:16,borderWidth:2,borderColor:'white',overflow:'hidden'},
  shutter:{width:78,height:78,borderWidth:3,borderColor:'white',alignItems:'center',justifyContent:'center',borderRadius:39},
});
