-- Daylo on Supabase, part 24: more on the vision board. Run after vision_board.sql (part 23). Undo with
-- vision_board_2_down.sql.
--
--   vision_items gets three more kinds:
--     - 'area': the photo you choose for an area of life on a year's board (School, Work, Spiritual…), one per area
--       per year. Its file is in the private "memories" bucket, like other photos.
--     - 'quote': the big line at the top of your board ("Dream big."), written by you, one per year.
--     - 'letter': a letter to yourself, sealed until the last day of that year, one per year (up to 4000 characters).
--   Every other kind keeps its old 300-character limit.
--   goals gets folder_color and folder_icon: how a project's folder looks on the Projects shelf (one of 8 colours
--   from the app's palette, and an emoji sticker). Both are optional and only change the look.
-- Runs as one transaction: it either all applies or nothing does.

begin;

alter table public.vision_items drop constraint vision_items_kind_check;
alter table public.vision_items drop constraint vision_items_body_check;
alter table public.vision_items drop constraint vision_items_check;

alter table public.vision_items add constraint vision_items_kind_check
  check (kind in ('photo', 'words', 'theme', 'area', 'quote', 'letter'));
alter table public.vision_items add constraint vision_items_body_check
  check (char_length(body) <= case when kind = 'letter' then 4000 else 300 end);
-- photos and area photos have a file (an area photo also names its area); the rest have text and no file
alter table public.vision_items add constraint vision_items_check
  check ((kind in ('photo', 'area') and path is not null and (kind = 'photo' or category_id is not null))
      or (kind not in ('photo', 'area') and path is null and char_length(btrim(body)) > 0));

create unique index uq_vision_area on public.vision_items (user_id, year, category_id) where kind = 'area';
create unique index uq_vision_quote on public.vision_items (user_id, year) where kind = 'quote';
create unique index uq_vision_letter on public.vision_items (user_id, year) where kind = 'letter';

alter table public.goals add column folder_color smallint check (folder_color between 0 and 7);
alter table public.goals add column folder_icon text check (char_length(folder_icon) <= 8);
grant update (folder_color, folder_icon) on public.goals to authenticated;

commit;
