'use client';

import { useAuth } from '@/lib/auth/context';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { SubscriptionGate } from '@/components/auth/SubscriptionGate';
import { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import Link from 'next/link';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import { PageTransition, StaggeredContainer, StaggeredItem, fadeInUp } from '@/components/ui/PageTransition';
import { motion } from 'framer-motion';
import { Camera, Calendar, TrendingUp, Award, Activity, BarChart3 } from 'lucide-react';

type Profile = {
  name: string | null;
  onboarding_completed: boolean;
};

type Stats = {
  totalAnalyses: number;
  averageScore: number;
  latestScore: number;
  activeRoutines: number;
  habitCompletion: number;
};

type LimitInfo = {
  allowed: boolean;
  remaining: number;
  limit: number;
  tier: string | null;
};

export default function DashboardPage() {
  const { user } = useAuth();
  const supabase = createClient();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [stats, setStats] = useState<Stats | null>(null);
  const [subscription, setSubscription] = useState<any>(null);
  const [limitInfo, setLimitInfo] = useState<LimitInfo | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (user) {
      loadData();
    }
  }, [user]);

  const loadData = async () => {
    if (!user) return;

    // Load profile
    const { data: profileData } = await supabase
      .from('profiles')
      .select('name, onboarding_completed')
      .eq('id', user.id)
      .single();

    if (profileData) {
      setProfile(profileData);
      if (!profileData.onboarding_completed) {
        window.location.href = '/onboarding';
        return;
      }
    }

    // Load stats
    const { data: analyses } = await supabase
      .from('analyses')
      .select('score, created_at')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false });

    const { data: routines } = await supabase
      .from('user_routines')
      .select('id')
      .eq('user_id', user.id)
      .eq('is_active', true);

    const today = new Date().toISOString().split('T')[0];
    const { data: todayHabits } = await supabase
      .from('habit_logs')
      .select('id')
      .eq('user_id', user.id)
      .eq('date', today);

    const totalTasks = (routines?.length || 0) * 5; // Approximate tasks per routine
    const completedTasks = todayHabits?.length || 0;

    setStats({
      totalAnalyses: analyses?.length || 0,
      averageScore: analyses && analyses.length > 0
        ? Math.round(analyses.reduce((sum, a) => sum + a.score, 0) / analyses.length)
        : 0,
      latestScore: analyses && analyses.length > 0 ? analyses[0].score : 0,
      activeRoutines: routines?.length || 0,
      habitCompletion: totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0,
    });

    // Load subscription
    const { data: subData } = await supabase
      .from('subscriptions')
      .select('tier, status')
      .eq('user_id', user.id)
      .eq('status', 'active')
      .single();

    setSubscription(subData);

    // Load limit info
    try {
      const limitResponse = await fetch('/api/analyses/limit');
      if (limitResponse.ok) {
        const limitData = await limitResponse.json();
        setLimitInfo(limitData);
      }
    } catch (error) {
      console.error('Failed to load limit info:', error);
    }

    setLoading(false);
  };

  if (loading) {
    return (
      <ProtectedRoute>
        <div className="min-h-screen bg-gradient-to-br from-gray-50 via-blue-50 to-purple-50">
          {/* Header Skeleton */}
          <div className="bg-white border-b border-gray-200 shadow-sm">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
              <div className="flex items-center justify-between">
                <div className="space-y-2">
                  <Skeleton className="h-10 w-64" />
                  <Skeleton className="h-5 w-48" />
                </div>
                <Skeleton className="h-8 w-32 rounded-full" />
              </div>
            </div>
          </div>

          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
            {/* Stats Grid Skeleton */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-6 mb-8">
              {[...Array(5)].map((_, i) => (
                <Skeleton key={i} className="h-32 rounded-xl" />
              ))}
            </div>

            {/* Quick Actions Skeleton */}
            <div className="mb-8">
              <Skeleton className="h-8 w-48 mb-4" />
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {[...Array(3)].map((_, i) => (
                  <Skeleton key={i} className="h-48 rounded-xl" />
                ))}
              </div>
            </div>
            
            {/* Additional Links Skeleton */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
               <Skeleton className="h-24 rounded-xl" />
               <Skeleton className="h-24 rounded-xl" />
            </div>
          </div>
        </div>
      </ProtectedRoute>
    );
  }

  const getScoreColor = (score: number) => {
    if (score >= 70) return 'text-green-600';
    if (score >= 50) return 'text-yellow-600';
    return 'text-red-600';
  };

  const getScoreBg = (score: number) => {
    if (score >= 70) return 'bg-gradient-to-br from-green-400 to-green-600';
    if (score >= 50) return 'bg-gradient-to-br from-yellow-400 to-yellow-600';
    return 'bg-gradient-to-br from-red-400 to-red-600';
  };

  return (
    <ProtectedRoute>
      <SubscriptionGate>
        <PageTransition>
        <div className="min-h-screen bg-gradient-to-br from-gray-50 via-blue-50 to-purple-50">
          {/* Header */}
          <motion.div
            className="bg-white border-b border-gray-200 shadow-sm"
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
          >
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
              <div className="flex items-center justify-between">
                <div>
                  <motion.h1
                    className="text-4xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent"
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.2, duration: 0.6 }}
                  >
                    Welcome{profile?.name ? `, ${profile.name}` : ''}! 👋
                  </motion.h1>
                  <motion.p
                    className="mt-2 text-gray-600"
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.3, duration: 0.6 }}
                  >
                    Track your oral hygiene journey and improve your smile
                  </motion.p>
                </div>
                {subscription && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ delay: 0.4, duration: 0.5, type: "spring", stiffness: 200 }}
                  >
                    <Badge variant="success" size="lg">
                      {subscription.tier === 'pro' ? '⭐ Pro' : 'Essential'} Plan
                    </Badge>
                  </motion.div>
                )}
              </div>
            </div>
          </motion.div>

          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          {/* Welcome Banner for New Users */}
          {stats?.totalAnalyses === 0 && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="mb-8"
            >
              <Card className="bg-gradient-to-r from-indigo-600 to-purple-600 text-white overflow-hidden relative">
                <div className="relative z-10 flex flex-col md:flex-row items-center justify-between p-6">
                  <div className="mb-6 md:mb-0 md:mr-6">
                    <h2 className="text-2xl font-bold mb-2">Ready to start your journey? 🚀</h2>
                    <p className="text-indigo-100 max-w-lg">
                      Take your first photo analysis to get your personalized SmileScore and hygiene plan. It only takes a minute!
                    </p>
                  </div>
                  <Link href="/dashboard/analysis">
                    <Button size="lg" className="bg-white text-indigo-600 hover:bg-indigo-50 border-none">
                      <Camera className="w-5 h-5 mr-2" />
                      Start Analysis
                    </Button>
                  </Link>
                </div>
                {/* Decorative circles */}
                <div className="absolute top-0 right-0 -mt-10 -mr-10 w-40 h-40 bg-white/10 rounded-full blur-3xl"></div>
                <div className="absolute bottom-0 left-0 -mb-10 -ml-10 w-40 h-40 bg-white/10 rounded-full blur-3xl"></div>
              </Card>
            </motion.div>
          )}

          {/* Stats Grid */}
          <StaggeredContainer className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-6 mb-8">
            <StaggeredItem>
              <Card className="bg-gradient-to-br from-blue-500 to-blue-600 text-white">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-blue-100 text-sm font-medium">Latest Score</p>
                    <p className={`text-4xl font-bold mt-2 ${getScoreColor(stats?.latestScore || 0)}`}>
                      {stats?.latestScore || '--'}
                    </p>
                  </div>
                  <div className={`p-4 rounded-full ${getScoreBg(stats?.latestScore || 0)}`}>
                    <Award className="w-8 h-8 text-white" />
                  </div>
                </div>
              </Card>
            </StaggeredItem>

            <StaggeredItem>
              <Card className="bg-gradient-to-br from-purple-500 to-purple-600 text-white">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-purple-100 text-sm font-medium">Average Score</p>
                    <p className="text-4xl font-bold mt-2">{stats?.averageScore || '--'}</p>
                  </div>
                  <div className="p-4 rounded-full bg-white/20">
                    <TrendingUp className="w-8 h-8 text-white" />
                  </div>
                </div>
              </Card>
            </StaggeredItem>

            <StaggeredItem>
              <Card className="bg-gradient-to-br from-green-500 to-green-600 text-white">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-green-100 text-sm font-medium">Total Analyses</p>
                    <p className="text-4xl font-bold mt-2">{stats?.totalAnalyses || 0}</p>
                  </div>
                  <div className="p-4 rounded-full bg-white/20">
                    <BarChart3 className="w-8 h-8 text-white" />
                  </div>
                </div>
              </Card>
            </StaggeredItem>

            <StaggeredItem>
              <Card className="bg-gradient-to-br from-orange-500 to-orange-600 text-white">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-orange-100 text-sm font-medium">Today's Progress</p>
                    <p className="text-4xl font-bold mt-2">{stats?.habitCompletion || 0}%</p>
                  </div>
                  <div className="p-4 rounded-full bg-white/20">
                    <Activity className="w-8 h-8 text-white" />
                  </div>
                </div>
              </Card>
            </StaggeredItem>

            {limitInfo && (
              <StaggeredItem>
                <Card className={`${limitInfo.tier === 'pro' ? 'bg-gradient-to-br from-purple-500 to-purple-600' : limitInfo.remaining <= 2 ? 'bg-gradient-to-br from-yellow-500 to-yellow-600' : 'bg-gradient-to-br from-indigo-500 to-indigo-600'} text-white`}>
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-white/90 text-sm font-medium">Analyses Remaining</p>
                      {limitInfo.tier === 'pro' ? (
                        <p className="text-2xl font-bold mt-2">Unlimited</p>
                      ) : (
                        <p className="text-4xl font-bold mt-2">{limitInfo.remaining}</p>
                      )}
                      {limitInfo.tier !== 'pro' && (
                        <p className="text-xs text-white/80 mt-1">of {limitInfo.limit} this month</p>
                      )}
                    </div>
                    <div className="p-4 rounded-full bg-white/20">
                      <Calendar className="w-8 h-8 text-white" />
                    </div>
                  </div>
                  {limitInfo.remaining <= 2 && limitInfo.tier !== 'pro' && (
                    <Link href="/pricing" className="block mt-3 text-xs text-white/90 hover:text-white underline">
                      Upgrade to Pro →
                    </Link>
                  )}
                </Card>
              </StaggeredItem>
            )}
          </StaggeredContainer>

          {/* Quick Actions */}
          <div className="mb-8">
            <motion.h2
              className="text-2xl font-bold text-gray-900 mb-4"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.6, duration: 0.6 }}
            >
              Quick Actions
            </motion.h2>
            <StaggeredContainer className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              <StaggeredItem>
                <Link href="/dashboard/analysis">
                  <Card hover className="text-center group">
                    <div className="flex justify-center mb-4">
                      <div className="p-4 bg-gradient-to-br from-blue-500 to-purple-600 rounded-full group-hover:scale-110 transition-transform">
                        <Camera className="w-8 h-8 text-white" />
                      </div>
                    </div>
                    <h3 className="text-xl font-semibold text-gray-900 mb-2">New Analysis</h3>
                    <p className="text-gray-600">
                      Take a photo and get your oral hygiene score
                    </p>
                  </Card>
                </Link>
              </StaggeredItem>

              <StaggeredItem>
                <Link href="/dashboard/routines">
                  <Card hover className="text-center group">
                    <div className="flex justify-center mb-4">
                      <div className="p-4 bg-gradient-to-br from-green-500 to-emerald-600 rounded-full group-hover:scale-110 transition-transform">
                        <Calendar className="w-8 h-8 text-white" />
                      </div>
                    </div>
                    <h3 className="text-xl font-semibold text-gray-900 mb-2">My Routines</h3>
                    <p className="text-gray-600">
                      Manage your daily oral hygiene routines
                    </p>
                  </Card>
                </Link>
              </StaggeredItem>

              <StaggeredItem>
                <Link href="/dashboard/analyses">
                  <Card hover className="text-center group">
                    <div className="flex justify-center mb-4">
                      <div className="p-4 bg-gradient-to-br from-purple-500 to-pink-600 rounded-full group-hover:scale-110 transition-transform">
                        <BarChart3 className="w-8 h-8 text-white" />
                      </div>
                    </div>
                    <h3 className="text-xl font-semibold text-gray-900 mb-2">View History</h3>
                    <p className="text-gray-600">
                      See all your past analyses and progress
                    </p>
                  </Card>
                </Link>
              </StaggeredItem>
            </StaggeredContainer>
          </div>

          {/* Additional Links */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Link href="/dashboard/habits">
              <Card hover>
                <div className="flex items-center">
                  <Activity className="w-6 h-6 text-blue-600 mr-3" />
                  <div>
                    <h3 className="font-semibold text-gray-900">Habit Tracker</h3>
                    <p className="text-sm text-gray-600">Track your daily habits</p>
                  </div>
                </div>
              </Card>
            </Link>

            <Link href="/dashboard/subscription">
              <Card hover>
                <div className="flex items-center">
                  <Award className="w-6 h-6 text-purple-600 mr-3" />
                  <div>
                    <h3 className="font-semibold text-gray-900">Subscription</h3>
                    <p className="text-sm text-gray-600">Manage your plan</p>
                  </div>
                </div>
              </Card>
            </Link>
          </div>
        </div>
      </div>
      </PageTransition>
      </SubscriptionGate>
    </ProtectedRoute>
  );
}
