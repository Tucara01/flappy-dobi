import type { Metadata } from 'next';

import '~/app/globals.css';
import { Providers } from '~/app/providers';
import { APP_NAME, APP_DESCRIPTION } from '~/lib/constants';

export const metadata: Metadata = {
  title: APP_NAME,
  description: APP_DESCRIPTION,
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="plt-desktop">
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              // Handle ethereum property redefinition errors from wallet extensions
              (function() {
                const originalDefineProperty = Object.defineProperty;
                Object.defineProperty = function(obj, prop, descriptor) {
                  if (prop === 'ethereum' && obj === window) {
                    try {
                      return originalDefineProperty.call(this, obj, prop, descriptor);
                    } catch (error) {
                      // Silently ignore ethereum redefinition errors
                      console.warn('Ethereum property redefinition blocked to prevent conflicts');
                      return obj;
                    }
                  }
                  return originalDefineProperty.call(this, obj, prop, descriptor);
                };
              })();
            `,
          }}
        />
      </head>
      <body>
        <Providers>
          {children}
        </Providers>
      </body>
    </html>
  );
}
