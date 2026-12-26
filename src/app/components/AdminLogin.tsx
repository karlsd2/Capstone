import { useState } from 'react';
import { Lock } from 'lucide-react';
import { Logo } from './Brand';

interface AdminLoginProps {
  onLogin: () => void;
  onBackToUser: () => void;
}

export function AdminLogin({ onLogin, onBackToUser }: AdminLoginProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (email && password) {
      onLogin();
    }
  };

  return (
    <div className="min-h-screen bg-black flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <Logo className="mx-auto mb-4 h-24 w-auto" />
          <h1 className="text-3xl text-white mb-2">Admin Portal</h1>
          <p className="text-gray-400">System Administration</p>
        </div>

        <form onSubmit={handleSubmit} className="bg-zinc-900 rounded-lg p-8 border border-zinc-800">
          <div className="mb-6">
            <label htmlFor="admin-email" className="block text-sm text-gray-300 mb-2">
              Admin Email
            </label>
            <input
              id="admin-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-4 py-3 bg-black border border-zinc-700 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-purple-600"
              placeholder="Enter admin email"
              required
            />
          </div>

          <div className="mb-6">
            <label htmlFor="admin-password" className="block text-sm text-gray-300 mb-2">
              Admin Password
            </label>
            <input
              id="admin-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-4 py-3 bg-black border border-zinc-700 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-purple-600"
              placeholder="Enter admin password"
              required
            />
          </div>

          <button
            type="submit"
            className="w-full py-3 bg-purple-600 hover:bg-purple-700 text-white rounded-lg transition-colors flex items-center justify-center gap-2"
          >
            <Lock className="w-4 h-4" />
            Admin Sign In
          </button>

          <button
            type="button"
            onClick={onBackToUser}
            className="w-full mt-3 py-3 bg-zinc-800 hover:bg-zinc-700 text-white rounded-lg transition-colors"
          >
            Back to User Login
          </button>

          <p className="text-center text-sm text-gray-500 mt-4">
            Demo: Use any email/password to access admin panel
          </p>
        </form>
      </div>
    </div>
  );
}
