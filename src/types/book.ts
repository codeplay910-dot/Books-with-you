export type BookSummary = {
  id: string; slug: string; title: string; authors: string[]; category: string;
  description: string; coverUrl: string | null; averageRating: number | null;
};
