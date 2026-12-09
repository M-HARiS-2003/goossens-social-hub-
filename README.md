# Goossens Heftrucks — Social Hub

Centralized social media publishing and scheduling hub for **Goossens Heftrucks BV** (`Lochristi, Belgium`), supporting **LinkedIn**, **Facebook**, and **Instagram** via the Buffer GraphQL API, Supabase Storage & PostgreSQL, and Gemini 3.5 Flash-Lite.

## 1-Click Vercel Deployment

1. Import this repository in **Vercel** (`Add New... -> Project`).
2. Add the following **Environment Variables** in Vercel Project Settings:

| Variable | Required | Purpose |
| :--- | :---: | :--- |
| `BUFFER_API_KEY` | Yes | Personal Buffer API key (`api.buffer.com`) |
| `BUFFER_ORGANIZATION_ID` | Optional | Auto-discovered if omitted |
| `BUFFER_LINKEDIN_CHANNEL_ID` | Optional | Auto-discovered if omitted |
| `BUFFER_FACEBOOK_CHANNEL_ID` | Optional | Auto-discovered if omitted |
| `BUFFER_INSTAGRAM_CHANNEL_ID` | Optional | Auto-discovered if omitted |
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | Supabase project URL (`https://xxxx.supabase.co`) |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Yes | Supabase publishable/anon key |
| `SUPABASE_SERVICE_ROLE_KEY` | Yes | Supabase secret/service role key (server-side only) |
| `GEMINI_API_KEY` | Optional | Enables Gemini 3.5 Flash-Lite Flemish caption generation (falls back to built-in templates if omitted) |
| `CRON_SECRET` | Recommended | Protects `/api/cron/publish-due` when called externally |

3. Deploy (configured via `vercel.json` for `fra1` Frankfurt EU region).

## Supabase Setup

1. Create a **public** Storage bucket named `social-media`.
2. Run in **SQL Editor**:

```sql
create table if not exists media_library (
  id uuid primary key default gen_random_uuid(),
  filename text not null,
  storage_path text unique not null,
  public_url text not null,
  media_type text not null check (media_type in ('image', 'video', 'document')),
  mime_type text not null,
  file_size_bytes bigint not null default 0,
  machine_ref text,
  created_at timestamptz default now()
);

create table if not exists social_posts (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  media_type text not null default 'none' check (media_type in ('none', 'image', 'carousel', 'video', 'document')),
  media_urls jsonb not null default '[]'::jsonb,
  media_label text,
  platforms jsonb not null default '[]'::jsonb,
  status text not null default 'draft' check (status in ('draft', 'scheduled', 'publishing', 'published', 'partial', 'failed')),
  scheduled_at timestamptz,
  published_at timestamptz,
  external_post_ids jsonb not null default '{}'::jsonb,
  error_log jsonb not null default '{}'::jsonb,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create index if not exists idx_social_posts_due
  on social_posts (status, scheduled_at)
  where status = 'scheduled';

alter table media_library enable row level security;
alter table social_posts enable row level security;

grant usage on schema public to service_role;
grant all on table public.media_library, public.social_posts to service_role;
```

## Scheduled Posting & Supabase Keep-Alive (`cron-job.org`)

Create one free cron job on [cron-job.org](https://cron-job.org/en/) running every **5 minutes**:

```text
https://YOUR-VERCEL-DOMAIN.vercel.app/api/cron/publish-due?secret=YOUR_CRON_SECRET
```

This dispatches due scheduled posts via Buffer **and** keeps your free-tier Supabase database active.
