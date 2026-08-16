export interface Newspaper {
  id: string;
  name: string;
  date: string; // yyyy-MM-dd
  filePath: string;
  thumbnailPath: string | null;
  fileSize: number | null;
  createdAt: string;
  updatedAt: string;
}
