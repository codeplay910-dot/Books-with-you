# Architecture

## Layers
| Layer | Folder | Rule |
|---|---|---|
| Pages, layouts, components | src/pages, layouts, components | No queries or business logic |
| Features (hooks, logic) | src/features/<name> | TanStack Query, forms, Zod |
| Data access | src/services | The only code that calls Supabase |
| Backend | supabase/migrations, functions | Authorization lives here |

## Data flow
Component -> feature hook -> service -> Supabase (RLS) or Edge Function.

## Security model
- RLS on every table. Route guards are for usability only.
- Roles come from `user_roles`, written only by trusted server-side provisioning.
- `books` bucket is private. An Edge Function checks session, policy acceptance, block
  status and publication state, then returns a short-lived signed URL.
- Public profile data is exposed through a view with approved columns only.

## Decisions to settle in Stage 2
- `user_roles`, `user_blocks`: admin-only writes; blocks checked inside RLS.
- Rating-only reviews: `review_text` nullable, `rating` nullable, at least one required.
- Spec additions needed: notifications, notification preferences, review reports
  (the listed `book_reports` covers books only), licensing fields on `book_editions`,
  privacy preference on `profiles`.
- Admin provisioning: one-off SQL run by the owner after first Google sign-in,
  matching a confirmed email and Google identity.

## i18n
The spec calls for i18next. Stage 1 uses a typed dictionary (missing Russian keys fail type check),
because i18next could not be installed. Swap it inside `components/context.tsx`.
