import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import * as Picker from 'expo-image-picker';
import { Camera, X } from 'lucide-react-native';
import { useState } from 'react';
import { Alert, Modal, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { selfieThumbnail } from '@/api/storage';
import type { FeedItem } from '@/api/types';
import { feedback } from '@/lib/haptics';
import { supabase } from '@/lib/supabase';
import { useUserId } from '@/store/session';
import { useColors } from '@/theme';
import { AppText } from './AppText';
import { Button } from './Button';
import { IconButton } from './IconButton';
import { ErrorView, LoadingView } from './StateViews';

type Reply = { sender: string; jpeg: string; profiles: { display_name: string } | null };

export function SelfieReply({ item, marked }: { item: FeedItem; marked: boolean }) {
  const { t, i18n } = useTranslation();
  const de = i18n.language === 'de';
  const repliesClient = useQueryClient();
  const user = useUserId();
  const colors = useColors();
  const [open, show] = useState(false);
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState('');
  const title = de ? 'Selfie-Antworten' : 'Selfie replies';
  const id = item.completion_id;
  // No image downloads while scrolling. Discard private images when closing.
  const replies = useQuery({
    queryKey: ['selfie-replies', user, id],
    enabled: open && !!user,
    gcTime: 0,
    queryFn: async () => {
      const { data, error } = await supabase.from('selfie_replies')
        .select('sender,jpeg,profiles(display_name)').eq('completion_id', id)
        .order('created_at', { ascending: false }).returns<Reply[]>();
      if (error) throw error;
      return data;
    },
  });
  const close = () => {
    if (busy) return;
    show(false);
    setDraft('');
    repliesClient.removeQueries({ queryKey: ['selfie-replies', user, id] });
  };
  async function run(action: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    try { await action(); }
    catch { Alert.alert(de ? 'Selfie nicht verfügbar. Versuch es erneut.' : 'Selfie unavailable. Please try again.'); }
    finally { setBusy(false); }
  }
  async function capture() {
    if (!(await Picker.requestCameraPermissionsAsync()).granted) {
      Alert.alert(de ? 'Erlaube den Kamerazugriff in den Einstellungen.' : 'Allow camera access in settings.');
      return;
    }
    const result = await Picker.launchCameraAsync({ cameraType: Picker.CameraType.front, mediaTypes: ['images'] });
    if (result.canceled) return;
    const uri = result.assets[0].uri;
    const jpeg = await selfieThumbnail(uri, 240);
    setDraft(jpeg.length > 65536 ? await selfieThumbnail(uri, 144) : jpeg);
  }
  async function send() {
    const { error } = await supabase.from('selfie_replies').insert({ completion_id: id, jpeg: draft });
    if (error) throw error;
    feedback('reaction');
    setDraft('');
    void repliesClient.invalidateQueries({queryKey: ['selfie-markers']});
    await replies.refetch();
  }
  async function remove(sender: string) {
    const { error } = await supabase.from('selfie_replies').delete().match({ completion_id: id, sender });
    if (error) throw error;
    void repliesClient.invalidateQueries({queryKey: ['selfie-markers']});
    await replies.refetch();
  }
  const image = (jpeg: string) => <Image source={{ uri: 'data:image/jpeg;base64,' + jpeg }}
    cachePolicy="none" style={{ width: 140, height: 175, borderRadius: 16, alignSelf: 'center' }} />;
  return (
    <>
      <IconButton plain icon={<View>
        <Camera size={22} strokeWidth={1.8} color={marked ? colors.accent : colors.text} />
        {marked && <View style={{position: 'absolute', right: -3, top: -3, backgroundColor: colors.accent, width: 7, height: 7, borderRadius: 4}} />}
      </View>}
        onPress={() => show(true)} accessibilityLabel={marked ? title + (de ? ' vorhanden' : ' available') : title} />
      <Modal visible={open} animationType="slide" presentationStyle="pageSheet" onRequestClose={close} allowSwipeDismissal={false}>
        <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
          <ScrollView contentContainerStyle={{ width: '100%', maxWidth: 520, alignSelf: 'center', padding: 20, gap: 18 }}>
            <View style={{flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between'}}>
              <AppText variant="heading">{title}</AppText>
              <IconButton disabled={busy} icon={<X size={20} color={colors.text}/>} onPress={close} accessibilityLabel={t('common.close')} />
            </View>
            <AppText variant="secondary">{item.is_own
              ? (de ? 'Nur du und die jeweilige Person sehen ihre Antwort.' : 'Only you and each sender see their reply.')
              : (de ? 'Nur für dich und ' : 'Only for you and ') + item.display_name}</AppText>
            {replies.isPending ? <LoadingView /> : replies.isError ? <ErrorView error={replies.error} onRetry={() => replies.refetch()} /> :
              replies.data.length ? replies.data.map(row => (
                <View key={row.sender} style={{ gap: 10, alignItems: 'center' }}>
                  {image(row.jpeg)}
                  <AppText>{row.profiles?.display_name}</AppText>
                  <Button variant="ghost" title={de ? 'Entfernen' : 'Remove'} disabled={busy} onPress={() =>
                    Alert.alert(de ? 'Antwort entfernen?' : 'Remove reply?', undefined, [
                      { text: t('common.cancel'), style: 'cancel' },
                      { text: de ? 'Entfernen' : 'Remove', style: 'destructive', onPress: () => run(() => remove(row.sender)) },
                    ])} />
                </View>
              )) : item.is_own ? <AppText>{de ? 'Noch keine Selfie-Antworten.' : 'No selfie replies yet.'}</AppText> : (
                <>
                  {draft ? image(draft) : null}
                  {draft ? <Button title={de ? 'Selfie senden' : 'Send selfie'} onPress={() => run(send)} loading={busy} /> : null}
                  <Button variant={draft ? 'ghost' : 'primary'} title={draft ? t('proof.retakeSelfie') : t('proof.shutterSelfie')}
                    disabled={busy} onPress={() => run(capture)} />
                </>
              )}
          </ScrollView>
        </SafeAreaView>
      </Modal>
    </>
  );
}
