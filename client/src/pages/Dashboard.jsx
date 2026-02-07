import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import { Plus, Edit, Eye, Trash2 } from 'lucide-react';

const Dashboard = () => {
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newProjectSlug, setNewProjectSlug] = useState('');
  const [newProjectTelegramId, setNewProjectTelegramId] = useState('');

  const fetchProjects = async () => {
    try {
      const res = await axios.get('/api/projects');
      setProjects(res.data);
    } catch (error) {
      console.error("Failed to fetch projects", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProjects();
  }, []);

  const handleDelete = async (slug) => {
    if (confirm(`Are you sure you want to delete ${slug}?`)) {
      try {
        await axios.delete(`/api/projects/${slug}`);
        fetchProjects();
      } catch (error) {
        alert('Failed to delete project');
      }
    }
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!newProjectSlug) return;
    try {
      await axios.post('/api/projects', {
        slug: newProjectSlug,
        telegram_id: newProjectTelegramId
      });
      setShowCreateModal(false);
      setNewProjectSlug('');
      setNewProjectTelegramId('');
      fetchProjects();
    } catch (error) {
        alert('Failed to create project');
    }
  };

  if (loading) return <div className="p-8">Loading projects...</div>;

  return (
    <div>
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-3xl font-bold text-gray-800">Project Gallery</h1>
        <button
          onClick={() => setShowCreateModal(true)}
          className="bg-blue-600 text-white px-4 py-2 rounded-lg flex items-center gap-2 hover:bg-blue-700 transition"
        >
          <Plus size={20} /> New Project
        </button>
      </div>

      <div className="bg-white rounded-lg shadow overflow-hidden">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Slug</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Telegram ID</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Brain</th>
              <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {projects?.length === 0 ? (
                <tr>
                    <td colSpan="4" className="px-6 py-10 text-center text-gray-500">
                        No projects found. Create one to get started.
                    </td>
                </tr>
            ) : (
                projects?.map((project) => (
                <tr key={project.slug}>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">{project.slug}</td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{project.telegram_id || '-'}</td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 capitalize">{project.preferred_brain}</td>
                    <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium flex justify-end gap-3">
                    <Link to={`/workspace/${project.slug}`} className="text-blue-600 hover:text-blue-900" title="Edit">
                        <Edit size={18} />
                    </Link>
                    <a href={`/v/${project.slug}`} target="_blank" rel="noopener noreferrer" className="text-green-600 hover:text-green-900" title="View Live">
                        <Eye size={18} />
                    </a>
                    <button onClick={() => handleDelete(project.slug)} className="text-red-600 hover:text-red-900" title="Delete">
                        <Trash2 size={18} />
                    </button>
                    </td>
                </tr>
                ))
            )}
          </tbody>
        </table>
      </div>

      {/* Create Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-md">
            <h2 className="text-xl font-bold mb-4">Create New Project</h2>
            <form onSubmit={handleCreate}>
              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 mb-1">Project Slug</label>
                <input
                  type="text"
                  value={newProjectSlug}
                  onChange={(e) => setNewProjectSlug(e.target.value)}
                  className="w-full border rounded px-3 py-2"
                  placeholder="e.g. my-landing-page"
                  required
                />
              </div>
              <div className="mb-6">
                <label className="block text-sm font-medium text-gray-700 mb-1">Telegram ID (Optional)</label>
                <input
                  type="text"
                  value={newProjectTelegramId}
                  onChange={(e) => setNewProjectTelegramId(e.target.value)}
                  className="w-full border rounded px-3 py-2"
                  placeholder="e.g. 12345678"
                />
              </div>
              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 text-gray-600 hover:bg-gray-100 rounded"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
                >
                  Create Project
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Dashboard;
