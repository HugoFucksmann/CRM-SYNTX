import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { Loader2 } from 'lucide-react';

export const ProtectedRoute = ({ children }: { children: React.ReactNode }) => {
  const { user, perfil, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-[#0b0b0d] flex items-center justify-center">
        <Loader2 className="w-10 h-10 text-[#ff5500] animate-spin" />
      </div>
    );
  }

  if (!user || !perfil) {
    const returnLocation = location.pathname === '/login' ? { pathname: '/' } : location;
    return <Navigate to="/login" state={{ from: returnLocation }} replace />;
  }

  return <>{children}</>;
};
