import { pageMetadata } from "@/shared/lib/seo/page-metadata";
import { BlogScreen } from "@/pages-flat/blog";

export const metadata = pageMetadata({
  title: "Блог о растениях — Зеленые усы",
  description: "Статьи и советы об уходе за комнатными и садовыми растениями от цветочной лавки «Зелёные усы».",
  path: "/blog",
  index: false,
});

export default function BlogPage() {
  return <main><BlogScreen /></main>;
}
