'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/lib/auth/context';
import { createClient } from '@/lib/supabase/client';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Calendar, Plus, Edit, Trash2 } from 'lucide-react';

type Appointment = {
  id: string;
  appointment_date: string;
  dentist_name: string | null;
  notes: string | null;
};

export function AppointmentTracker() {
  const { user } = useAuth();
  const supabase = createClient();
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    appointment_date: '',
    dentist_name: '',
    notes: '',
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (user) {
      loadAppointments();
    }
  }, [user]);

  const loadAppointments = async () => {
    if (!user) return;

    const { data } = await supabase
      .from('dental_appointments')
      .select('*')
      .eq('user_id', user.id)
      .order('appointment_date', { ascending: true });

    if (data) {
      setAppointments(data);
    }
    setLoading(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    try {
      if (editingId) {
        await supabase
          .from('dental_appointments')
          .update({
            appointment_date: formData.appointment_date,
            dentist_name: formData.dentist_name || null,
            notes: formData.notes || null,
          })
          .eq('id', editingId)
          .eq('user_id', user.id);
      } else {
        await supabase.from('dental_appointments').insert({
          user_id: user.id,
          appointment_date: formData.appointment_date,
          dentist_name: formData.dentist_name || null,
          notes: formData.notes || null,
        });
      }

      setShowForm(false);
      setEditingId(null);
      setFormData({ appointment_date: '', dentist_name: '', notes: '' });
      loadAppointments();
    } catch (error: any) {
      alert(error.message || 'Failed to save appointment');
    }
  };

  const handleEdit = (appointment: Appointment) => {
    setEditingId(appointment.id);
    setFormData({
      appointment_date: new Date(appointment.appointment_date).toISOString().slice(0, 16),
      dentist_name: appointment.dentist_name || '',
      notes: appointment.notes || '',
    });
    setShowForm(true);
  };

  const handleDelete = async (id: string) => {
    if (!user || !confirm('Are you sure you want to delete this appointment?')) return;

    await supabase.from('dental_appointments').delete().eq('id', id).eq('user_id', user.id);
    loadAppointments();
  };

  const upcomingAppointments = appointments.filter(
    (apt) => new Date(apt.appointment_date) >= new Date()
  );
  const pastAppointments = appointments.filter(
    (apt) => new Date(apt.appointment_date) < new Date()
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold text-gray-900 flex items-center">
          <Calendar className="w-6 h-6 mr-2 text-blue-600" />
          Appointments
        </h2>
        <Button onClick={() => setShowForm(!showForm)}>
          <Plus className="w-4 h-4 mr-2" />
          Add Appointment
        </Button>
      </div>

      {showForm && (
        <Card>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Appointment Date & Time
              </label>
              <input
                type="datetime-local"
                value={formData.appointment_date}
                onChange={(e) => setFormData({ ...formData, appointment_date: e.target.value })}
                required
                className="w-full px-4 py-2 border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Dentist Name (Optional)
              </label>
              <input
                type="text"
                value={formData.dentist_name}
                onChange={(e) => setFormData({ ...formData, dentist_name: e.target.value })}
                className="w-full px-4 py-2 border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Notes (Optional)</label>
              <textarea
                value={formData.notes}
                onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                rows={3}
                className="w-full px-4 py-2 border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500"
              />
            </div>
            <div className="flex gap-3">
              <Button type="submit">{editingId ? 'Update' : 'Add'} Appointment</Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setShowForm(false);
                  setEditingId(null);
                  setFormData({ appointment_date: '', dentist_name: '', notes: '' });
                }}
              >
                Cancel
              </Button>
            </div>
          </form>
        </Card>
      )}

      {upcomingAppointments.length > 0 && (
        <div>
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Upcoming</h3>
          <div className="space-y-3">
            {upcomingAppointments.map((apt) => (
              <Card key={apt.id}>
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-2">
                      <h4 className="font-semibold text-gray-900">
                        {new Date(apt.appointment_date).toLocaleDateString('en-US', {
                          weekday: 'long',
                          year: 'numeric',
                          month: 'long',
                          day: 'numeric',
                          hour: 'numeric',
                          minute: '2-digit',
                        })}
                      </h4>
                      <Badge variant="info">Upcoming</Badge>
                    </div>
                    {apt.dentist_name && (
                      <p className="text-sm text-gray-600 mb-1">Dentist: {apt.dentist_name}</p>
                    )}
                    {apt.notes && <p className="text-sm text-gray-700">{apt.notes}</p>}
                  </div>
                  <div className="flex gap-2">
                    <Button size="sm" variant="outline" onClick={() => handleEdit(apt)}>
                      <Edit className="w-4 h-4" />
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => handleDelete(apt.id)}>
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        </div>
      )}

      {pastAppointments.length > 0 && (
        <div>
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Past Appointments</h3>
          <div className="space-y-3">
            {pastAppointments.map((apt) => (
              <Card key={apt.id} className="opacity-75">
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-2">
                      <h4 className="font-semibold text-gray-900">
                        {new Date(apt.appointment_date).toLocaleDateString('en-US', {
                          year: 'numeric',
                          month: 'long',
                          day: 'numeric',
                        })}
                      </h4>
                    </div>
                    {apt.dentist_name && (
                      <p className="text-sm text-gray-600">Dentist: {apt.dentist_name}</p>
                    )}
                  </div>
                </div>
              </Card>
            ))}
          </div>
        </div>
      )}

      {appointments.length === 0 && !loading && (
        <Card>
          <div className="text-center py-12 text-gray-500">
            <Calendar className="w-12 h-12 mx-auto mb-4 text-gray-400" />
            <p>No appointments yet</p>
            <p className="text-sm mt-2">Add your first appointment to get started</p>
          </div>
        </Card>
      )}
    </div>
  );
}

