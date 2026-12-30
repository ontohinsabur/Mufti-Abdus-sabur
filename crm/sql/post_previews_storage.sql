-- পোস্টের ছবির স্থায়ী কপি: upsert-এর জন্য SELECT অনুমতিও লাগে; এটা না থাকায় প্রতিটি আপলোড আটকে যেত
create policy "post previews read" on storage.objects for select to authenticated using (bucket_id = 'post-previews');
delete from public.link_previews where canonical ~ '^https?://(www\.|m\.|web\.)?facebook\.com/(watch|reel|login)?/?$' and coalesce(image,'') = '';
