'use client';

import { useEffect, useState } from 'react';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { SubscriptionGate } from '@/components/auth/SubscriptionGate';
import { useAuth } from '@/lib/auth/context';
import { createClient } from '@/lib/supabase/client';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { ReportGenerator } from '@/components/dentist/ReportGenerator';
import { AppointmentTracker } from '@/components/dentist/AppointmentTracker';
import { PreVisitChecklist } from '@/components/dentist/PreVisitChecklist';
import { motion } from 'framer-motion';
import { FileText, Calendar, ClipboardList } from 'lucide-react';

export default function DentistPage() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<'reports' | 'appointments' | 'checklist'>('reports');

  return (
    <ProtectedRoute>
      <SubscriptionGate>
        <div className="min-h-screen bg-gradient-to-br from-gray-50 via-blue-50 to-purple-50 py-8">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="mb-8">
            <h1 className="text-4xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent mb-2">
              Dentist Integration
            </h1>
            <p className="text-gray-600">
              Export reports, track appointments, and prepare for dental visits
            </p>
          </div>

          <div className="mb-6 flex gap-2 border-b">
            {[
              { id: 'reports' as const, label: 'Reports', icon: FileText },
              { id: 'appointments' as const, label: 'Appointments', icon: Calendar },
              { id: 'checklist' as const, label: 'Pre-Visit Checklist', icon: ClipboardList },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`px-6 py-3 font-medium transition-all border-b-2 ${
                  activeTab === tab.id
                    ? 'border-blue-600 text-blue-600'
                    : 'border-transparent text-gray-600 hover:text-gray-900'
                }`}
              >
                <tab.icon className="w-5 h-5 inline mr-2" />
                {tab.label}
              </button>
            ))}
          </div>

          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
          >
            {activeTab === 'reports' && <ReportGenerator />}
            {activeTab === 'appointments' && <AppointmentTracker />}
            {activeTab === 'checklist' && <PreVisitChecklist />}
          </motion.div>
        </div>
      </div>
      </SubscriptionGate>
    </ProtectedRoute>
  );
}

