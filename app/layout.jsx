import "./globals.css";
export const metadata = { title: "ID Photo Studio" };
export default function Layout({ children }) {
  return <html lang="en"><body className="bg-white text-slate-900 antialiased">{children}</body></html>;
}
