import { NextResponse } from 'next/server';
import {
  getSupabaseAdmin,
  isSupabaseConfigured,
  MEDIA_BUCKET,
} from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

function mapDbItem(row: Record<string, unknown>) {
  const bytes = Number(row.file_size_bytes || 0);
  return {
    id: String(row.id),
    filename: String(row.filename || ''),
    machineRef: String(row.machine_ref || row.filename || ''),
    mediaType: (row.media_type as 'image' | 'video' | 'document') || 'image',
    mimeType: String(row.mime_type || 'application/octet-stream'),
    sizeLabel: `${(bytes / (1024 * 1024)).toFixed(1)} MB`,
    publicUrl: String(row.public_url || ''),
    previewUrl: String(row.public_url || ''),
    createdAt: String(row.created_at || new Date().toISOString()),
  };
}

export async function GET() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ configured: false, items: [] });
  }

  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from('media_library')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      return NextResponse.json({ configured: true, items: [], error: error.message }, { status: 500 });
    }

    return NextResponse.json({
      configured: true,
      items: (data || []).map(mapDbItem),
    });
  } catch (err) {
    return NextResponse.json(
      { configured: true, items: [], error: err instanceof Error ? err.message : 'Supabase error' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      {
        configured: false,
        error:
          'Supabase is not configured yet. Add SUPABASE_SERVICE_ROLE_KEY in .env.local to upload files.',
      },
      { status: 503 }
    );
  }

  const contentTypeHeader = request.headers.get('content-type') || '';

  // Path A: Register metadata for a file already uploaded directly via /api/media/presign
  if (contentTypeHeader.includes('application/json')) {
    let body: {
      filename?: string;
      storagePath?: string;
      publicUrl?: string;
      mimeType?: string;
      fileSizeBytes?: number;
      machineRef?: string;
    };
    try {
      body = (await request.json()) as typeof body;
    } catch {
      return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
    }

    const filename = String(body.filename || '').trim();
    const storagePath = String(body.storagePath || '').trim();
    const publicUrl = String(body.publicUrl || '').trim();
    const mimeType = String(body.mimeType || 'application/octet-stream').trim();
    const fileSizeBytes = Number(body.fileSizeBytes || 0);
    const machineRef = String(
      body.machineRef || filename.replace(/\.[^.]+$/, '')
    ).trim();

    if (!filename || !storagePath || !publicUrl) {
      return NextResponse.json(
        { error: 'Missing filename, storagePath, or publicUrl.' },
        { status: 400 }
      );
    }

    const isVideo = mimeType.startsWith('video/');
    const isPdf = mimeType === 'application/pdf' || filename.toLowerCase().endsWith('.pdf');
    const mediaType: 'image' | 'video' | 'document' = isVideo
      ? 'video'
      : isPdf
      ? 'document'
      : 'image';

    try {
      const supabase = getSupabaseAdmin();
      const { data: inserted, error: dbError } = await supabase
        .from('media_library')
        .insert({
          filename,
          storage_path: storagePath,
          public_url: publicUrl,
          media_type: mediaType,
          mime_type: mimeType,
          file_size_bytes: fileSizeBytes,
          machine_ref: machineRef,
        })
        .select('*')
        .single();

      if (dbError || !inserted) {
        return NextResponse.json(
          { error: dbError?.message || 'Failed to save media_library record.' },
          { status: 500 }
        );
      }

      return NextResponse.json(
        { configured: true, item: mapDbItem(inserted as Record<string, unknown>) },
        { status: 201 }
      );
    } catch (err) {
      return NextResponse.json(
        { error: err instanceof Error ? err.message : 'Failed to save metadata.' },
        { status: 500 }
      );
    }
  }

  // Path B: Direct multipart upload fallback (small files < 4.5 MB)
  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ error: 'Expected multipart/form-data or application/json.' }, { status: 400 });
  }

  const file = formData.get('file');
  if (!(file instanceof File)) {
    return NextResponse.json({ error: 'Missing file field.' }, { status: 400 });
  }

  const machineRef = String(formData.get('machineRef') || file.name.replace(/\.[^.]+$/, '')).trim();
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  const storagePath = `uploads/${Date.now()}-${safeName}`;

  const isVideo = file.type.startsWith('video/');
  const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
  const mediaType: 'image' | 'video' | 'document' = isVideo
    ? 'video'
    : isPdf
    ? 'document'
    : 'image';

  try {
    const supabase = getSupabaseAdmin();
    const buffer = Buffer.from(await file.arrayBuffer());

    const { error: uploadError } = await supabase.storage
      .from(MEDIA_BUCKET)
      .upload(storagePath, buffer, {
        contentType: file.type || 'application/octet-stream',
        upsert: false,
      });

    if (uploadError) {
      return NextResponse.json({ error: uploadError.message }, { status: 500 });
    }

    const { data: pub } = supabase.storage.from(MEDIA_BUCKET).getPublicUrl(storagePath);
    const publicUrl = pub.publicUrl;

    const { data: inserted, error: dbError } = await supabase
      .from('media_library')
      .insert({
        filename: file.name,
        storage_path: storagePath,
        public_url: publicUrl,
        media_type: mediaType,
        mime_type: file.type || 'application/octet-stream',
        file_size_bytes: file.size,
        machine_ref: machineRef,
      })
      .select('*')
      .single();

    if (dbError || !inserted) {
      return NextResponse.json(
        { error: dbError?.message || 'Failed to save media_library record.' },
        { status: 500 }
      );
    }

    return NextResponse.json(
      { configured: true, item: mapDbItem(inserted as Record<string, unknown>) },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Upload failed' },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: 'Supabase is not configured.' }, { status: 503 });
  }

  const url = new URL(request.url);
  const id = url.searchParams.get('id')?.trim();
  if (!id) {
    return NextResponse.json({ error: 'Missing id query parameter.' }, { status: 400 });
  }

  try {
    const supabase = getSupabaseAdmin();
    const { data: row, error: fetchError } = await supabase
      .from('media_library')
      .select('id, storage_path')
      .eq('id', id)
      .single();

    if (fetchError || !row) {
      return NextResponse.json({ error: 'Media item not found.' }, { status: 404 });
    }

    if (row.storage_path) {
      await supabase.storage.from(MEDIA_BUCKET).remove([String(row.storage_path)]);
    }

    const { error: deleteError } = await supabase.from('media_library').delete().eq('id', id);
    if (deleteError) {
      return NextResponse.json({ error: deleteError.message }, { status: 500 });
    }

    return NextResponse.json({ deleted: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Delete failed' },
      { status: 500 }
    );
  }
}
