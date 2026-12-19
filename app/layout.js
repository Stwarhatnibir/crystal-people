import './globals.css';

export const metadata = {
  title: 'Crystal People (Lite)',
  description: 'Monthly performance check-ins for Crystal Group',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
