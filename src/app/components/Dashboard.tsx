import { useTournamentCatalog } from '../lib/tournamentCatalog';
import { useState } from 'react';
import { TournamentList } from './TournamentList';
import { RegistrationForm } from './RegistrationForm';
import { Logo } from './Brand';
import { LogOut, Trophy, Users, Calendar } from 'lucide-react';

interface DashboardProps {
  userEmail: string;
  onLogout: () => void;
}

export function Dashboard({ userEmail, onLogout }: DashboardProps) {
  const [activeView, setActiveView] = useState<'tournaments' | 'register'>('tournaments');
  const [registrations, setRegistrations] = useState<any[]>([]);

  const handleRegistration = (data: any) => {
    setRegistrations([...registrations, { ...data, id: Date.now(), registeredAt: new Date() }]);
    setActiveView('tournaments');
  };

  const { tournaments } = useTournamentCatalog();
  const stats = [
    { label: 'Upcoming Tournaments', value: tournaments.filter(event => ['Upcoming', 'Registration Open', 'Registration Closed'].includes(event.status)).length, icon: Trophy, color: 'text-red-600' },
    { label: 'Total Participants', value: tournaments.reduce((total, event) => total + event.athletes, 0), icon: Users, color: 'text-blue-600' },
    { label: 'Your Registrations', value: registrations.length.toString(), icon: Calendar, color: 'text-green-600' },
  ];

  return (
    <div className="min-h-screen bg-black">
      {/* Header */}
      <header className="bg-zinc-900 border-b border-zinc-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center gap-3">
              <Logo className="h-10 w-auto" />
              <div>
                <h1 className="text-white">User Dashboard</h1>
                <p className="text-xs text-gray-400">{userEmail}</p>
              </div>
            </div>
            <button
              onClick={onLogout}
              className="flex items-center gap-2 px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-white rounded-lg transition-colors"
            >
              <LogOut className="w-4 h-4" />
              Logout
            </button>
          </div>
        </div>
      </header>

      {/* Stats */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
          {stats.map((stat) => {
            const Icon = stat.icon;
            return (
              <div key={stat.label} className="bg-zinc-900 border border-zinc-800 rounded-lg p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-gray-400 text-sm">{stat.label}</p>
                    <p className="text-3xl text-white mt-2">{stat.value}</p>
                  </div>
                  <Icon className={`w-10 h-10 ${stat.color}`} />
                </div>
              </div>
            );
          })}
        </div>

        {/* Navigation Tabs */}
        <div className="flex gap-4 mb-6 border-b border-zinc-800">
          <button
            onClick={() => setActiveView('tournaments')}
            className={`pb-3 px-1 border-b-2 transition-colors ${
              activeView === 'tournaments'
                ? 'border-red-600 text-white'
                : 'border-transparent text-gray-400 hover:text-white'
            }`}
          >
            Tournaments
          </button>
          <button
            onClick={() => setActiveView('register')}
            className={`pb-3 px-1 border-b-2 transition-colors ${
              activeView === 'register'
                ? 'border-red-600 text-white'
                : 'border-transparent text-gray-400 hover:text-white'
            }`}
          >
            Register
          </button>
        </div>

        {/* Content */}
        {activeView === 'tournaments' ? (
          <TournamentList registrations={registrations} />
        ) : (
          <RegistrationForm onSubmit={handleRegistration} />
        )}
      </div>
    </div>
  );
}
