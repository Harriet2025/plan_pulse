-- Removes part 23 (vision_board.sql): the vision board and everything pinned on it. Its photos stay in the
-- "memories" bucket (part 22); delete them in Storage if you want them gone (Supabase does not delete stored files
-- from SQL). Run as one transaction.

begin;
drop table if exists public.vision_items;
drop function if exists private.vision_items_limit();
commit;
