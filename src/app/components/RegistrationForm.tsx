import { registrationIsOpen } from "../lib/tournamentTiming";
import { useTournamentCatalog } from "../lib/tournamentCatalog";
import { useState } from "react";
import { UserCircle, Award, Calendar } from "lucide-react";

interface RegistrationFormProps {
  onSubmit: (data: any) => void;
}

export function RegistrationForm({
  onSubmit,
}: RegistrationFormProps) {
  const [formData, setFormData] = useState({
    name: "",
    belt: "",
    age: "",
    category: "",
    tournament: "",
  });

  const { tournaments } = useTournamentCatalog();
  const open = tournaments.filter(event => event.status === "Registration Open");
  const selected = open.find(event => event.id === formData.tournament);
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || !registrationIsOpen(selected.id, selected.registrationName ?? selected.name)) {
      window.alert("Choose a tournament that is open for registration.");
      return;
    }
    onSubmit(formData);
    setFormData({
      name: "",
      belt: "",
      age: "",
      category: "",
      tournament: "",
    });
  };

  const handleChange = (field: string, value: string) => {
    setFormData({ ...formData, [field]: value });
  };

  return (
    <div className="max-w-2xl">
      <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-8">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 bg-red-600 rounded-lg flex items-center justify-center">
            <UserCircle className="w-6 h-6 text-white" />
          </div>
          <div>
            <h2 className="text-2xl text-white">
              Tournament Registration
            </h2>
            <p className="text-gray-400 text-sm">
              Register for an upcoming tournament
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div>
            <label
              htmlFor="name"
              className="block text-sm text-gray-300 mb-2"
            >
              Full Name
            </label>
            <input
              id="name"
              type="text"
              value={formData.name}
              onChange={(e) =>
                handleChange("name", e.target.value)
              }
              className="w-full px-4 py-3 bg-black border border-zinc-700 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-red-600"
              placeholder="Enter your full name"
              required
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="age"
                className="block text-sm text-gray-300 mb-2"
              >
                Age
              </label>
              <input
                id="age"
                type="number"
                value={formData.age}
                onChange={(e) =>
                  handleChange("age", e.target.value)
                }
                className="w-full px-4 py-3 bg-black border border-zinc-700 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-red-600"
                placeholder="Age"
                required
              />
            </div>

            <div>
              <label
                htmlFor="belt"
                className="block text-sm text-gray-300 mb-2"
              >
                Belt Rank
              </label>
              <select
                id="belt"
                value={formData.belt}
                onChange={(e) =>
                  handleChange("belt", e.target.value)
                }
                className="w-full px-4 py-3 bg-black border border-zinc-700 rounded-lg text-white focus:outline-none focus:border-red-600"
                required
              >
                <option value="">Select belt</option>
                <option value="white">White Belt</option>
                <option value="yellow">Yellow Belt</option>
                <option value="orange">Orange Belt</option>
                <option value="green">Green Belt</option>
                <option value="purple">Purple Belt</option>
                <option value="blue">Blue Belt</option>
                <option value="brown">Brown Belt</option>
                <option value="red">Red Belt</option>
                <option value="red-black-poom">Red-Black Poom Belt</option>
                <option value="black-1">
                  1st Dan Black Belt
                </option>
                <option value="black-2">
                  2nd Dan Black Belt
                </option>
                <option value="black-3">
                  3rd Dan Black Belt
                </option>
                <option value="black-4+">
                  4th Dan+ Black Belt
                </option>
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="tournament"
              className="block text-sm text-gray-300 mb-2"
            >
              Tournament
            </label>
            <select
              id="tournament"
              value={formData.tournament}
              onChange={(e) =>
                setFormData({ ...formData, tournament: e.target.value, category: "" })
              }
              className="w-full px-4 py-3 bg-black border border-zinc-700 rounded-lg text-white focus:outline-none focus:border-red-600"
              required
            >
              <option value="">Select tournament</option>
              {open.map(event => <option key={event.id} value={event.id}>{event.name}</option>)}
            </select>
          </div>

          <div>
            <label
              htmlFor="category"
              className="block text-sm text-gray-300 mb-2"
            >
              Competition Category
            </label>
            <select
              id="category"
              value={formData.category}
              onChange={(e) =>
                handleChange("category", e.target.value)
              }
              className="w-full px-4 py-3 bg-black border border-zinc-700 rounded-lg text-white focus:outline-none focus:border-red-600"
              required
            >
              <option value="">Select category</option>
              {[...new Set(selected?.divisions.map(item => item.event))].map(category =>
                <option key={category} value={category.toLowerCase()}>{category}</option>)}
            </select>
          </div>

          <div className="flex gap-4">
            <button
              type="submit"
              className="flex-1 py-3 bg-red-600 hover:bg-red-700 text-white rounded-lg transition-colors flex items-center justify-center gap-2"
            >
              <Award className="w-5 h-5" />
              Submit Registration
            </button>
          </div>
        </form>

        <div className="mt-6 p-4 bg-zinc-800/50 border border-zinc-700 rounded-lg">
          <p className="text-gray-400 text-sm">
            <strong className="text-white">Note:</strong>
          </p>
        </div>
      </div>
    </div>
  );
}
