import { supabase } from "@/integrations/supabase/client";
import { Newspaper } from "@/types/newspaper";

const BUCKET = "newspapers";

function toNewspaper(row: any): Newspaper {
  return {
    id: row.id,
    name: row.name,
    date: row.date,
    filePath: row.file_path,
    thumbnailPath: row.thumbnail_path ?? null,
    fileSize: row.file_size ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

const urlCache = new Map<string, { url: string; expires: number }>();

export const newspaperService = {
  list: async (): Promise<Newspaper[]> => {
    const { data, error } = await supabase
      .from("newspapers")
      .select("*")
      .order("date", { ascending: false });
    if (error) {
      console.error("Error fetching newspapers:", error);
      return [];
    }
    return (data || []).map(toNewspaper);
  },

  getByDate: async (date: string): Promise<Newspaper | null> => {
    const { data, error } = await supabase
      .from("newspapers")
      .select("*")
      .eq("date", date)
      .maybeSingle();
    if (error) {
      console.error("Error fetching newspaper:", error);
      return null;
    }
    return data ? toNewspaper(data) : null;
  },

  /** Signed URL, cached in-memory so PDFs/thumbnails aren't re-signed on every render. */
  getSignedUrl: async (path: string, expiresIn = 3600): Promise<string | null> => {
    const cached = urlCache.get(path);
    if (cached && cached.expires > Date.now() + 60_000) return cached.url;

    const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(path, expiresIn);
    if (error || !data) {
      console.error("Error signing url:", error);
      return null;
    }
    urlCache.set(path, { url: data.signedUrl, expires: Date.now() + expiresIn * 1000 });
    return data.signedUrl;
  },

  upload: async ({
    name,
    date,
    file,
    thumbnail,
    replace,
    onProgress,
  }: {
    name: string;
    date: string;
    file: File;
    thumbnail?: Blob | null;
    replace?: boolean;
    onProgress?: (pct: number) => void;
  }): Promise<{ newspaper?: Newspaper; error?: string }> => {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return { error: "You must be signed in to upload." };

    const existing = await newspaperService.getByDate(date);
    if (existing && !replace) {
      return { error: `A newspaper already exists for ${date}: "${existing.name}".` };
    }

    const stamp = Date.now();
    const basePath = `${user.id}/${date}-${stamp}`;
    const filePath = `${basePath}.pdf`;
    const thumbPath = thumbnail ? `${basePath}-thumb.jpg` : null;

    onProgress?.(10);
    const { error: uploadError } = await supabase.storage
      .from(BUCKET)
      .upload(filePath, file, { contentType: "application/pdf", upsert: false });
    if (uploadError) return { error: uploadError.message };

    onProgress?.(70);
    if (thumbnail && thumbPath) {
      const { error: thumbError } = await supabase.storage
        .from(BUCKET)
        .upload(thumbPath, thumbnail, { contentType: "image/jpeg", upsert: false });
      if (thumbError) console.error("Thumbnail upload failed:", thumbError);
    }

    onProgress?.(85);
    const payload = {
      user_id: user.id,
      name,
      date,
      file_path: filePath,
      thumbnail_path: thumbPath,
      file_size: file.size,
    };

    let row: any = null;
    let dbError: any = null;

    if (existing && replace) {
      const res = await supabase
        .from("newspapers")
        .update(payload)
        .eq("id", existing.id)
        .select()
        .single();
      row = res.data;
      dbError = res.error;
      if (!dbError) {
        const stale = [existing.filePath, existing.thumbnailPath].filter(Boolean) as string[];
        if (stale.length) await supabase.storage.from(BUCKET).remove(stale);
      }
    } else {
      const res = await supabase.from("newspapers").insert(payload).select().single();
      row = res.data;
      dbError = res.error;
    }

    if (dbError) {
      await supabase.storage.from(BUCKET).remove([filePath, ...(thumbPath ? [thumbPath] : [])]);
      return { error: dbError.message };
    }

    onProgress?.(100);
    return { newspaper: toNewspaper(row) };
  },

  remove: async (newspaper: Newspaper): Promise<boolean> => {
    const paths = [newspaper.filePath, newspaper.thumbnailPath].filter(Boolean) as string[];
    if (paths.length) await supabase.storage.from(BUCKET).remove(paths);
    const { error } = await supabase.from("newspapers").delete().eq("id", newspaper.id);
    if (error) {
      console.error("Error deleting newspaper:", error);
      return false;
    }
    paths.forEach((p) => urlCache.delete(p));
    return true;
  },
};
