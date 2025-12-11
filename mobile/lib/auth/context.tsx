import React, { createContext, useContext, useEffect, useState } from 'react';
import { supabase } from '../supabase/client';
import type { User, Session } from '@supabase/supabase-js';

const emailRedirectTo = process.env.EXPO_PUBLIC_EMAIL_REDIRECT || 'smilescore://auth/callback';

type AuthContextType = {
  user: User | null;
  session: Session | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextType>({
  user: null,
  session: null,
  loading: true,
  signIn: async () => {},
  signUp: async () => {},
  signOut: async () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Get initial session
    supabase.auth.getSession()
      .then(({ data: { session }, error }) => {
        if (error) {
          console.error('Error getting session:', error);
          // Clear invalid session data and sign out to remove bad tokens
          // This handles cases like "refresh_token_not_found"
          supabase.auth.signOut().catch(() => {
            // Ignore sign out errors - token might already be cleared
          });
          setSession(null);
          setUser(null);
        } else {
          setSession(session);
          setUser(session?.user ?? null);
        }
        setLoading(false);
      })
      .catch((error) => {
        console.error('Error getting session:', error);
        // Clear invalid session data on error and sign out to remove bad tokens
        supabase.auth.signOut().catch(() => {
          // Ignore sign out errors - token might already be cleared
        });
        setSession(null);
        setUser(null);
        setLoading(false);
      });

    // Listen for auth changes
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      // Handle token refresh errors - if session becomes null due to refresh failure, clear state
      if (event === 'TOKEN_REFRESHED' && !session) {
        // Token refresh failed, clear invalid tokens
        supabase.auth.signOut().catch(() => {
          // Ignore sign out errors
        });
        setSession(null);
        setUser(null);
        setLoading(false);
      } else if (event === 'SIGNED_OUT') {
        setSession(null);
        setUser(null);
        setLoading(false);
      } else {
        // For all other events (SIGNED_IN, TOKEN_REFRESHED with session, etc.), update state
        setSession(session);
        setUser(session?.user ?? null);
        setLoading(false);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  const signIn = async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    if (error) throw error;
  };

  const signUp = async (email: string, password: string) => {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo,
      },
    });

    if (error) throw error;

    // Check if user was created but needs confirmation
    if (data.user && !data.session) {
      // User created but not confirmed - this is normal
      // In development, you might want to auto-confirm or guide user
      console.log('User created, check email for confirmation');
    }
  };

  const signOut = async () => {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
    setUser(null);
    setSession(null);
  };

  return (
    <AuthContext.Provider value={{ user, session, loading, signIn, signUp, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

