import { useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { Check, MoreHorizontal, Send, X } from 'lucide-react-native';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, type TextInputInstance, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { addComment, deleteComment, editComment } from '@/api/social';
import type { Comment } from '@/api/types';
import { ActionSheet } from '@/components/ActionSheet';
import { AppText } from '@/components/AppText';
import { IconButton } from '@/components/IconButton';
import { ModalHeader } from '@/components/ModalHeader';
import { ProofPhoto } from '@/components/ProofPhoto';
import { ErrorView, LoadingView } from '@/components/StateViews';
import { TextField } from '@/components/TextField';
import { useCompletion } from '@/api/photos';
import { useComments } from '@/hooks/queries';
import { postClosesAt, useOpenPosts } from '@/hooks/useOpenPosts';
import { usePhotoActions } from '@/hooks/usePhotoActions';
import { useSafetyActions } from '@/hooks/useSafetyActions';
import { formatPostTime } from '@/i18n/format';
import { errorMessage } from '@/lib/errors';
import { goBack } from '@/lib/nav';
import { useUserId } from '@/store/session';
import { layout, makeStyles, radius, spacing, useColors } from '@/theme';

const MAX_LENGTH = 300;

// One proof with its comments.
export default function CompletionScreen() {
  const styles = useStyles();
  const colors = useColors();
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const userId = useUserId();
  const queryClient = useQueryClient();
  const post = useCompletion(id);
  const comments = useComments(id);
  const safety = useSafetyActions();
  // Only if this page is still open: otherwise the app would go back one page too far.
  const open = useRef(true);
  useEffect(() => {
    open.current = true;
    return () => { open.current = false; };
  }, []);
  const photoOptions = usePhotoActions(() => { if (open.current) goBack(); });
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [editing, setEditing] = useState<Comment | null>(null); // the own comment being changed
  const field = useRef<TextInputInstance>(null);
  const list = useRef<React.ComponentRef<typeof ScrollView>>(null);

  // A friend's post closes while you look at it: photos and comments go away.
  const posts = useMemo(() => (post.data && !post.data.is_own ? [post.data] : []), [post.data]);
  const closed = useOpenPosts(posts).length < posts.length;
  const item = closed ? undefined : post.data;

  async function onSend() {
    if (!userId || !text.trim()) return;
    setSending(true);
    try {
      if (editing) await editComment(editing.id, text);
      else await addComment(id, userId, text);
      setText('');
      setEditing(null);
      queryClient.invalidateQueries({ queryKey: ['comments', id] });
      queryClient.invalidateQueries({ queryKey: ['feed'] });
    } catch (e) {
      Alert.alert(errorMessage(e));
    } finally {
      setSending(false);
    }
  }

  function startEdit(comment: Comment) {
    setEditing(comment);
    setText(comment.body);
    // The menu has to be gone before the keyboard can come up.
    setTimeout(() => field.current?.focus(), 400);
  }

  function stopEdit() {
    setEditing(null);
    setText('');
  }

  function onCommentMenu(comment: Comment) {
    const canDelete = comment.is_own || item?.is_own;
    safety.openMenu(undefined, [
      ...(comment.is_own && !item?.archived ? [{ label: t('comments.edit'), onPress: () => startEdit(comment) }] : []),
      ...(canDelete
        ? [
            {
              label: t('comments.delete'),
              destructive: true,
              onPress: async () => {
                try {
                  await deleteComment(comment.id);
                  if (editing?.id === comment.id) stopEdit();
                  queryClient.invalidateQueries({ queryKey: ['comments', id] });
                  queryClient.invalidateQueries({ queryKey: ['feed'] });
                } catch (e) {
                  Alert.alert(errorMessage(e));
                }
              },
            },
          ]
        : []),
      ...(!comment.is_own
        ? [
            { label: t('report.comment'), onPress: () => safety.openReport('comment', comment.id) },
            {
              label: t('block.action'),
              destructive: true,
              onPress: () => safety.confirmBlock(comment.user_id, comment.display_name),
            },
          ]
        : []),
    ]);
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {/* The close button stays at the top while the page scrolls. */}
        <View style={styles.header}>
          <ModalHeader title={item?.title ?? t('comments.title')} right={item?.is_own ? (
            <IconButton icon={<MoreHorizontal size={22} color={colors.text} />} accessibilityLabel={t('photo.optionsA11y')}
              onPress={() => safety.openMenu(undefined, photoOptions(item))} />
          ) : null} />
        </View>
        <ScrollView ref={list} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive">
          {item?.archived ? <AppText variant="secondary">{t('archive.note')}</AppText> : null}
          {item ? (
            <ProofPhoto closesAt={item.is_own ? undefined : postClosesAt(item.created_at)} backPath={item.back} frontPath={item.front} questTitle={item.title} />
          ) : null}
          {item?.note ? <AppText variant="body">{item.note}</AppText> : null}

          {post.isError || closed ? null : (
            <AppText variant="heading" accessibilityRole="header">
              {t('comments.title')}
            </AppText>
          )}
          {closed ? (
            <AppText variant="body">{t('errors.NOT_FOUND')}</AppText>
          ) : post.isError ? (
            <ErrorView error={post.error} onRetry={() => post.refetch()} />
          ) : comments.isPending ? (
            <LoadingView />
          ) : comments.isError ? (
            <ErrorView error={comments.error} onRetry={() => comments.refetch()} />
          ) : comments.data.length === 0 ? (
            <AppText variant="secondary">{t('comments.empty')}</AppText>
          ) : (
            comments.data.map((c) => (
              <View key={c.id} style={styles.comment}>
                <View style={styles.commentHeader}>
                  <View style={styles.flex}>
                    <AppText variant="bodyStrong">{c.is_own ? t('feed.you') : c.display_name}</AppText>
                    {/* Their times would tell a stranger roughly when the photo was taken. */}
                    <AppText variant="label">{[item?.time_hidden ? null : formatPostTime(c.created_at), c.edited ? t('comments.edited') : null].filter(Boolean).join(' · ')}</AppText>
                  </View>
                  <IconButton
                    icon={<MoreHorizontal size={20} color={colors.muted} />}
                    onPress={() => onCommentMenu(c)}
                    accessibilityLabel={t('comments.optionsA11y')}
                  />
                </View>
                <AppText variant="body">{c.body}</AppText>
              </View>
            ))
          )}
        </ScrollView>

        {item && !item.archived ? (
          <View style={styles.inputBox}>
            {editing ? (
              <View style={styles.editing}>
                <AppText variant="label" style={styles.flex}>{t('comments.editing')}</AppText>
                <IconButton icon={<X size={18} color={colors.muted} />} onPress={stopEdit} accessibilityLabel={t('comments.cancelEdit')} />
              </View>
            ) : null}
            <View style={styles.inputRow}>
              <View style={styles.flex}>
                <TextField
                  ref={field}
                  hideLabel
                  label={t('comments.inputLabel')}
                  placeholder={t('comments.placeholder')}
                  value={text}
                  onChangeText={setText}
                  maxLength={MAX_LENGTH}
                  multiline
                  style={styles.input}
                  // With the keyboard up, the last comments should still be in view.
                  onFocus={() => setTimeout(() => list.current?.scrollToEnd({ animated: true }), 300)}
                />
              </View>
              <IconButton
                icon={editing ? <Check size={22} color={text.trim() ? colors.text : colors.muted} /> : <Send size={22} color={text.trim() ? colors.text : colors.muted} />}
                onPress={onSend}
                disabled={!text.trim() || sending}
                accessibilityLabel={t(editing ? 'comments.save' : 'comments.send')}
              />
            </View>
          </View>
        ) : null}
      </KeyboardAvoidingView>
      <ActionSheet
        visible={!!safety.sheet}
        title={safety.sheet?.title}
        options={safety.sheet?.options ?? []}
        onClose={safety.closeSheet}
      />
    </SafeAreaView>
  );
}

const useStyles = makeStyles((colors) => ({
  safe: { flex: 1, backgroundColor: colors.bg },
  flex: { flex: 1 },
  header: { paddingHorizontal: layout.screenPadding },
  content: {
    paddingHorizontal: layout.screenPadding,
    paddingBottom: spacing.xl,
    gap: spacing.md,
  },
  comment: {
    backgroundColor: colors.surface,
    borderRadius: radius.button,
    padding: spacing.md,
    gap: spacing.xs,
  },
  commentHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  inputBox: {
    paddingHorizontal: layout.screenPadding,
    paddingVertical: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    backgroundColor: colors.bg,
  },
  editing: { flexDirection: 'row', alignItems: 'center' },
  inputRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  input: { minHeight: 44, maxHeight: 110, paddingVertical: spacing.sm + 2 },
}));
