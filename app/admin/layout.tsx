import type { Metadata } from "next";
export const metadata: Metadata = {
  title: "Administración | EstampaSur",
  robots: { index: false, follow: false },
  alternates: null,
};
export default function AdminLayout({children}:{children:React.ReactNode}) {
  return children;
}
