import { pageMetadata } from "@/shared/lib/seo/page-metadata";
import { ContactPageContent } from "@/pages-flat/contact";

export const metadata = pageMetadata({
  title: "Контакты — Зеленые усы",
  description: "Свяжитесь с цветочной лавкой «Зелёные усы» по вопросам наличия растений, заказа и доставки. Самовывоз в Новозыбкове.",
  path: "/contact",
});

export default function ContactPage() {
  return <ContactPageContent />;
}
