begin;

alter table public.survivor_case_evidence drop constraint if exists survivor_case_evidence_media_type_check;
alter table public.survivor_case_evidence add constraint survivor_case_evidence_media_type_check
  check (media_type in ('image/jpeg','image/png','image/webp','application/pdf','text/plain','audio/webm','audio/ogg','audio/mpeg','audio/mp3','audio/mp4','video/mp4','video/webm'));
update storage.buckets set allowed_mime_types = array_append(allowed_mime_types, 'audio/mp3')
  where id = 'survivor-case-evidence' and not ('audio/mp3' = any(allowed_mime_types));

alter table public.survivor_cases
  add column voice_transcript text check (voice_transcript is null or char_length(voice_transcript) <= 10000),
  add column voice_transcript_language text check (voice_transcript_language is null or voice_transcript_language in ('en','am','ti','om','aa','so')),
  add column voice_transcription_method text check (voice_transcription_method is null or voice_transcription_method in ('provider','manual')),
  add column voice_transcription_provider text check (voice_transcription_provider is null or char_length(voice_transcription_provider) <= 100),
  add column voice_transcript_approved_at timestamptz,
  add column voice_translation text check (voice_translation is null or char_length(voice_translation) <= 10000),
  add column voice_translation_language text check (voice_translation_language is null or voice_translation_language in ('en','am','ti','om','aa','so')),
  add column voice_translation_provider text check (voice_translation_provider is null or char_length(voice_translation_provider) <= 100),
  add column voice_translation_approved_at timestamptz,
  add constraint submitted_voice_text_approved check (state = 'draft' or
    ((voice_transcript is null or voice_transcript_approved_at is not null) and
     (voice_translation is null or voice_translation_approved_at is not null)));

grant insert (voice_transcript, voice_transcript_language, voice_transcription_method, voice_transcription_provider,
  voice_transcript_approved_at, voice_translation, voice_translation_language, voice_translation_provider,
  voice_translation_approved_at) on public.survivor_cases to authenticated;
grant update (voice_transcript, voice_transcript_language, voice_transcription_method, voice_transcription_provider,
  voice_transcript_approved_at, voice_translation, voice_translation_language, voice_translation_provider,
  voice_translation_approved_at) on public.survivor_cases to authenticated;

create or replace function public.submit_tilla_case(p_case uuid)
returns table(case_reference text) language plpgsql security definer set search_path = ''
as $$
begin
  if not (select public.tilla_can_access('user')) then return; end if;
  return query update public.survivor_cases c set state = 'submitted', submitted_at = clock_timestamp(), updated_at = clock_timestamp()
    where c.id = p_case and c.reporter_id = (select auth.uid()) and c.state = 'draft'
      and c.violence_type is not null and cardinality(c.authorized_services) > 0
      and c.recipient_consent and c.submission_consent
      and (c.voice_transcript is null or c.voice_transcript_approved_at is not null)
      and (c.voice_translation is null or c.voice_translation_approved_at is not null)
    returning c.case_reference;
end
$$;

commit;
