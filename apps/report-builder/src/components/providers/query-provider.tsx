'use client';

import { QueryClientProvider } from '@tanstack/react-query';
import { queryClient } from '@/lib/query-client';
import dynamic from 'next/dynamic';

// Dynamically import ReactQueryDevtools to prevent RSC bundler issues
const ReactQueryDevtools = dynamic(
  () => import('@tanstack/react-query-devtools').then((mod) => ({
    default: mod.ReactQueryDevtools,
  })),
  { 
    ssr: false,
    loading: () => null 
  }
);

interface QueryProviderProps {
  children: React.ReactNode;
}

export function QueryProvider({ children }: QueryProviderProps) {
  return (
    <QueryClientProvider client={queryClient}>
      {children}
      {/* Temporarily disabled due to RSC bundler issue in Next.js 15.5.3 + React 19
          TODO: Re-enable when Next.js fixes the segment-explorer-node.js bundler bug */}
      {/* {process.env.NODE_ENV === 'development' && (
        <ReactQueryDevtools initialIsOpen={false} />
      )} */}
    </QueryClientProvider>
  );
}