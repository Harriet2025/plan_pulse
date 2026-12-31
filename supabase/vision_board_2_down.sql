-- Removes part 24 (vision_board_2.sql): area photos, the board's quote, the letters and project folder looks go; the rest of the vision
-- board stays. Their photos stay in the "memories" bucket: delete them in Storage if you want them gone.
-- Run as one transaction.

begin;
delete from public.vision_items where kind in ('area', 'quote', 'letter');
drop index if exists public.uq_vision_area;
drop index if exists public.uq_vision_quote;
drop index if exists public.uq_vision_letter;
alter table public.vision_items drop constraint vision_items_kind_check;
alter table public.vision_items drop constraint vision_items_body_check;
alter table public.vision_items drop constraint vision_items_check;
alter table public.vision_items add constraint vision_items_kind_check check (kind in ('photo', 'words', 'theme'));
alter table public.vision_items add constraint vision_items_body_check check (char_length(body) <= 300);
alter table public.vision_items add constraint vision_items_check
  check ((kind = 'photo' and path is not null) or (kind <> 'photo' and path is null and char_length(btrim(body)) > 0));
revoke update (folder_color, folder_icon) on public.goals from authenticated;
alter table public.goals drop column if exists folder_color;
alter table public.goals drop column if exists folder_icon;
commit;
