// demo-project/app/page.tsx
// This is a sample AI-generated SaaS dashboard for UIForge to edit.

export default function DashboardPage() {
  return (
    <div className="min-h-screen bg-gray-50">
      {/* Nav */}
      <nav className="bg-white border-b border-gray-200 px-6 py-3 flex items-center justify-between">
        <h1 className="text-lg font-bold text-gray-900">MySaaS Dashboard</h1>
        <button className="p-2 bg-blue-500 text-white rounded">Upgrade</button>
      </nav>

      {/* Main */}
      <main className="max-w-7xl mx-auto px-6 py-8">
        {/* Stats */}
        <div className="grid grid-cols-3 gap-4 mb-8">
          <div className="bg-white p-4 border border-gray-200 rounded">
            <p className="text-sm text-gray-500">Total Users</p>
            <p className="text-2xl font-bold text-gray-900">12,480</p>
          </div>
          <div className="bg-white p-4 border border-gray-200 rounded">
            <p className="text-sm text-gray-500">Revenue</p>
            <p className="text-2xl font-bold text-gray-900">$48,200</p>
          </div>
          <div className="bg-white p-4 border border-gray-200 rounded">
            <p className="text-sm text-gray-500">Active Plans</p>
            <p className="text-2xl font-bold text-gray-900">3,210</p>
          </div>
        </div>

        {/* Table */}
        <div className="bg-white border border-gray-200 rounded">
          <div className="px-4 py-3 border-b border-gray-200">
            <h2 className="text-base font-semibold text-gray-900">Recent Signups</h2>
          </div>
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100">
                <th className="px-4 py-2 text-left text-gray-500 font-medium">Name</th>
                <th className="px-4 py-2 text-left text-gray-500 font-medium">Plan</th>
                <th className="px-4 py-2 text-left text-gray-500 font-medium">Status</th>
              </tr>
            </thead>
            <tbody>
              {[
                { name: "Alice Johnson", plan: "Pro", status: "Active" },
                { name: "Bob Smith", plan: "Starter", status: "Trial" },
                { name: "Carol White", plan: "Enterprise", status: "Active" },
              ].map((row) => (
                <tr key={row.name} className="border-b border-gray-50">
                  <td className="px-4 py-3 text-gray-900">{row.name}</td>
                  <td className="px-4 py-3 text-gray-600">{row.plan}</td>
                  <td className="px-4 py-3">
                    <span className="px-2 py-0 text-xs bg-green-100 text-green-700 rounded">
                      {row.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </main>
    </div>
  );
}
