
import { useEffect, useState } from 'react'
import { supabase } from './supabase'
import './styles/AdminDashboard.css'

type AdminStats = {
  total_users: number
  total_businesses: number
  retail_shops: number
  wholesalers: number
}

function AdminDashboard() {
  const [stats, setStats] = useState<AdminStats>({
    total_users: 0,
    total_businesses: 0,
    retail_shops: 0,
    wholesalers: 0,
  })

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadStats = async () => {
    setLoading(true)
    setError('')

    const { data, error } = await supabase.rpc(
      'get_admin_dashboard_stats'
    )

    if (error) {
      setError(error.message)
    } else if (data) {
      setStats(data as AdminStats)
    }

    setLoading(false)
  }

  useEffect(() => {
    loadStats()
  }, [])

  const signOut = async () => {
    await supabase.auth.signOut()
  }

  return (
    <div className="admin-page">
      <header className="admin-header">
        <div>
          <h1>KIBS TECH HUB</h1>
          <p>Platform Administration</p>
        </div>

        <button onClick={signOut} className="admin-logout">
          Sign Out
        </button>
      </header>

      <main className="admin-content">
        <section className="admin-welcome">
          <div>
            <h2>Administrator Dashboard</h2>
            <p>
              Monitor Kibs Business Manager platform activity.
            </p>
          </div>

          <button onClick={loadStats} disabled={loading}>
            {loading ? 'Loading...' : '↻ Refresh'}
          </button>
        </section>

        {error && (
          <div className="admin-error">
            Could not load statistics: {error}
          </div>
        )}

        <section className="admin-stats-grid">
          <div className="admin-stat-card">
            <span>Registered Users</span>
            <strong>{loading ? '...' : stats.total_users}</strong>
          </div>

          <div className="admin-stat-card">
            <span>Total Businesses</span>
            <strong>{loading ? '...' : stats.total_businesses}</strong>
          </div>

          <div className="admin-stat-card">
            <span>Retail Shops</span>
            <strong>{loading ? '...' : stats.retail_shops}</strong>
          </div>

          <div className="admin-stat-card">
            <span>Wholesalers</span>
            <strong>{loading ? '...' : stats.wholesalers}</strong>
          </div>
        </section>

        <section className="admin-information">
          <h2>Platform Information</h2>
          <p>
            <strong>Product:</strong> Kibs Business Manager
          </p>
          <p>
            <strong>Developer:</strong> Kibs Tech Hub
          </p>
          <p>
            <strong>Pricing:</strong> Free forever
          </p>
          <p>
            <strong>Supported businesses:</strong> Retail Shop and Wholesale
          </p>
        </section>
      </main>
    </div>
  )
}

export default AdminDashboard
