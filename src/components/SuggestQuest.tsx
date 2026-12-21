import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Alert, View } from 'react-native';

import { useLanguage } from '@/hooks/queries';
import { supabase } from '@/lib/supabase';
import { useStaffRole } from '@/store/remote';
import { AppText } from './AppText';
import { Button } from './Button';
import { TextField } from './TextField';

export function SuggestQuest() {
  const de = useLanguage() === 'de';
  const staff = useStaffRole();
  const [open, toggle] = useState(false);
  const [idea, change] = useState('');
  const [busy, saving] = useState(false);
  const inbox = useQuery({ queryKey: ['ideas',staff], enabled: !!staff && open, queryFn: async () => {
    const {data,error} = await supabase.from('quest_ideas').select('id,city_id,idea').order('created_at',{ascending:false}).limit(50);
    if (error) throw error;
    return data;
  }});
  async function send() {
    saving(true);
    try {
      const {error} = await supabase.rpc('submit_quest_idea',{p_idea:idea.trim()});
      if (error) throw error;
      change('');
      if (staff) void inbox.refetch();
      Alert.alert(de ? 'Danke! Deine Idee ist zur Prüfung eingereicht.' : 'Thanks! Your idea is awaiting review.');
    } catch { Alert.alert(de ? 'Einreichen fehlgeschlagen. Maximal 5 Ideen pro Tag.' : 'Submission failed. Limit of 5 ideas per day.'); }
    finally { saving(false); }
  }
  if (!open) return <Button variant="secondary" title={de ? 'Quest vorschlagen' : 'Suggest a quest'} onPress={() => toggle(true)} />;
  return <View style={{gap:10}}>
    <TextField label={de ? 'Was sollen andere in deiner Stadt ausprobieren?' : 'What should people try in your city?'} value={idea} onChangeText={change} maxLength={500} multiline editable={!busy} hint={idea.trim().length+' / 500 · min. 8'} />
    <Button title={de ? 'Einreichen' : 'Submit'} onPress={send} disabled={idea.trim().length < 8} loading={busy} />
    <Button variant="ghost" title={de ? 'Schließen' : 'Close'} onPress={() => toggle(false)} />
    {staff && inbox.data?.map(row => <AppText key={row.id}>{row.city_id} · {row.idea}</AppText>)}
  </View>;
}
