import React from 'react'
import ReactDOM from 'react-dom/client'
import { RouterProvider } from 'react-router-dom' // <-- Importar RouterProvider
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ReactQueryDevtools } from '@tanstack/react-query-devtools'
import { router } from './router' // <-- Importar tu configuración de rutas
import './index.css'
import { AuthProvider } from './context/AuthContext'
import { Toaster } from 'react-hot-toast'

const queryClient = new QueryClient()

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <Toaster
      position="top-center"
      reverseOrder={false}
      toastOptions={{
        style: {
          background: '#0f172a',
          border: '1px solid #334155',
          borderRadius: '14px',
          boxShadow: '0 10px 25px rgba(15, 23, 42, 0.18)',
          color: '#f8fafc',
          fontWeight: 600,
          padding: '12px 16px',
        },
        success: {
          iconTheme: {
            primary: '#10b981',
            secondary: '#0f172a',
          },
        },
        error: {
          iconTheme: {
            primary: '#f97316',
            secondary: '#0f172a',
          },
        },
      }}
    />
    <QueryClientProvider client={queryClient}>
      
      <AuthProvider>
      <RouterProvider router={router} />
      </AuthProvider>
      
      <ReactQueryDevtools initialIsOpen={false} />
    </QueryClientProvider>

  </React.StrictMode>,
)