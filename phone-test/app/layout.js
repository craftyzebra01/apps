import "./globals.css";

export const metadata = {
  title: "Phone Test",
  description: "A simple mobile tap counter.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
